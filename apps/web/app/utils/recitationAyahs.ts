// specs/yasin-tahlil/spec.md (Editing) — ayahs an admin added that the bundle lacks.
import { bundledAyah } from '@wsb/data/recitation'
import { ayahsIn, withoutBasmalah, type TextBlock } from '@wsb/data/recitation/text'
import { getCorpus } from '~/composables/useQuran'

/** By `"surah:ayah"`; throws when the corpus cannot be reached. */
export async function loadAyahs(blocks: readonly TextBlock[]): Promise<Record<string, string>> {
  const missing = ayahsIn(blocks).filter(({ surah, ayah }) => !bundledAyah(surah, ayah))
  const texts = await getCorpus().texts(missing)
  return Object.fromEntries(
    missing.flatMap(({ surah, ayah }, i) => {
      const text = texts[i]
      return text ? [[`${surah}:${ayah}`, withoutBasmalah(surah, ayah, text)]] : []
    }),
  )
}
