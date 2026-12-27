// Manual monthly import of MORA prayer times into Supabase.
// One record per prayer time. Runtime shells never read MORA: they read the
// Supabase copy, offline first. Run this once per month.
//
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-mora.ts
//   node scripts/import-mora.ts --month 2026-11          a specific month
//   node scripts/import-mora.ts --dry-run                fetch + normalize only
//   node scripts/import-mora.ts --sql > seed.sql         print SQL instead
//
// Source: the prayer times table on https://www.mora.gov.bn/
import { bruneiNow, monthOf } from '../packages/core/src/index.ts'
import {
  HIJRI_MONTH_COLUMNS,
  toHijriMonthRows,
  toHijriMonths,
  withPublishedStarts,
} from '../packages/data/src/hijri.ts'
import {
  fetchMoraItems,
  normalizeMoraItems,
  toSql,
  type PrayerTimeRecord,
} from '../packages/data/src/mora.ts'

/** `--month YYYY-MM`, else the current Brunei month. */
function targetMonth(): string {
  const index = process.argv.indexOf('--month')
  if (index === -1) return monthOf(bruneiNow().date)
  const value = process.argv[index + 1] ?? ''
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new Error(`Invalid --month value: ${value}`)
  }
  return value
}

/**
 * specs/data/spec.md — the import wrote MORA's Hijri dates; a recorded moon
 * sighting still wins, and new months are added.
 */
async function updateHijriMonths(
  url: string,
  key: string,
  records: PrayerTimeRecord[],
): Promise<void> {
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
  const read = await fetch(
    `${url}/rest/v1/hijri_months?select=${HIJRI_MONTH_COLUMNS}`,
    { headers },
  )
  if (!read.ok) throw new Error(`Reading Hijri months failed: ${read.status}`)
  const months = withPublishedStarts(toHijriMonths(await read.json()), records)
  const saved = await fetch(`${url}/rest/v1/rpc/save_hijri_months`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ months: toHijriMonthRows(months) }),
  })
  if (!saved.ok) {
    throw new Error(`Saving Hijri months failed: ${saved.status} ${await saved.text()}`)
  }
}

async function upsert(
  url: string,
  key: string,
  records: PrayerTimeRecord[],
): Promise<void> {
  const response = await fetch(`${url}/rest/v1/prayer_times`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(
      records.map((record) => ({
        prayer_date: record.prayerDate,
        prayer: record.prayer,
        time: record.time,
        hijri_date: record.hijriDate,
        source_url: record.sourceUrl,
      })),
    ),
  })
  if (!response.ok) {
    throw new Error(
      `Supabase upsert failed: ${response.status} ${await response.text()}`,
    )
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const sql = process.argv.includes('--sql')
  const month = targetMonth()
  const log = sql ? console.error : console.log

  log(`MORA ${month} (one month)`)
  const items = await fetchMoraItems(month)
  if (items.length === 0) throw new Error(`MORA has not published ${month}`)
  const records = normalizeMoraItems(items)
  log(`${items.length} days -> ${records.length} prayer-time records`)

  if (sql) {
    process.stdout.write(toSql(records))
    return
  }

  if (dryRun) {
    console.log(JSON.stringify(records.slice(0, 8), null, 2))
    return
  }

  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  }

  for (let index = 0; index < records.length; index += 500) {
    await upsert(url, key, records.slice(index, index + 500))
  }
  await updateHijriMonths(url, key, records)
  console.log(`saved ${records.length} records to ${url}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
