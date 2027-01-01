import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import AppFooter from './AppFooter.vue'
import { MINI_APPS } from '~/utils/miniApps'

const NAMES = ['Waktu sembahyang', 'Hari istimewa', 'Qadha puasa', 'Masjid', 'Anak bulan', 'Gerhana', 'Tasbih', 'Yasin dan tahlil', 'Doa pilihan', 'Bacaan', 'Cabaran Ayat Al-Quran']

// specs/web/spec.md — organism: district + menu controls.
const meta: Meta<typeof AppFooter> = {
  title: 'Organisms/AppFooter',
  component: AppFooter,
  args: {
    districtLabel: 'Daerah',
    district: 'bruneiMuara',
    districtOptions: [
      { value: 'bruneiMuara', label: 'Brunei dan Muara' },
      { value: 'tutong', label: 'Tutong' },
      { value: 'belait', label: 'Belait' },
    ],
    menuLabel: 'Menu',
    settingsLabel: 'Tetapan',
    backLabel: 'Kembali',
    languageLabel: 'Bahasa',
    locale: 'ms',
    themeModeLabel: 'Mod warna',
    themeMode: 'dark',
    themeModes: [
      { value: 'dark', label: 'Gelap' },
      { value: 'light', label: 'Cerah' },
    ],
    themePaletteLabel: 'Warna utama',
    palette: 'yellow',
    paletteOptions: [
      { id: 'yellow', label: 'Kuning', color: '#facc15' },
      { id: 'green', label: 'Hijau', color: '#34d399' },
    ],
    customColor: '#facc15',
    customColorLabel: 'Tersuai',
    timeFormatLabel: 'Format masa',
    timeFormat: '24h',
    timeFormatOptions: [
      { value: '24h', label: '24 jam' },
      { value: '12h', label: '12 jam' },
    ],
    handModeLabel: 'Mod tangan',
    handMode: 'right',
    handModeOptions: [
      { value: 'right', label: 'Tangan kanan' },
      { value: 'left', label: 'Tangan kiri' },
    ],
    languages: [
      { code: 'ms', name: 'Bahasa Melayu' },
      { code: 'en', name: 'English' },
    ],
    downloadsLabel: 'Platform lain',
    installLabel: 'Pasang aplikasi',
    showInstall: true,
    apps: MINI_APPS.map(({ id, icon, group }, i) => ({ id, icon, group, label: NAMES[i]! })),
    onApp: fn(),
    notificationsLabel: 'Notifikasi',
    helpLabel: 'Bantuan',
    aboutLabel: 'Perihal',
    feedbackLabel: 'Maklum balas',
    unreadLabel: 'Ada notifikasi belum dibaca',
    hasUnread: false,
    reloadDataLabel: 'Muat semula data',
    reloadAppLabel: 'Muat semula aplikasi',
    yourDataLabel: 'Data anda',
    privacyLabel: 'Privasi',
    shareLabel: 'Kongsi waktu sembahyang',
    shareImageLabel: 'Gambar',
    shareFormattedLabel: 'Teks berformat',
    shareRawLabel: 'Teks mentah',
    notificationLabel: 'Hidupkan notifikasi',
    notificationsEnabled: false,
    notificationsSupported: true,
    'onUpdate:district': fn(),
    'onUpdate:locale': fn(),
    'onUpdate:themeMode': fn(),
    'onUpdate:palette': fn(),
    'onUpdate:customColor': fn(),
    'onUpdate:timeFormat': fn(),
    'onUpdate:handMode': fn(),
    onShare: fn(),
    onDownloads: fn(),
    onInstall: fn(),
    onHelp: fn(),
    onNotifications: fn(),
    onAbout: fn(),
    onFeedback: fn(),
    onReloadData: fn(),
    onReloadApp: fn(),
    onYourData: fn(),
    onPrivacy: fn(),
    onToggleNotifications: fn(),
  },
}
export default meta

type Story = StoryObj<typeof AppFooter>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('radiogroup', { name: 'Daerah' }),
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Menu' })).toBeVisible()
  },
}

export const MenuOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await waitFor(() => expect(canvas.getByRole('menuitem', { name: 'Tetapan' })).toBeVisible())
    await expect(
      canvas.getByRole('menuitem', { name: 'Platform lain' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Tasbih' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Cabaran Ayat Al-Quran' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Waktu sembahyang' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Notifikasi' }),
    ).toBeVisible()
    await expect(canvas.getByRole('menuitem', { name: 'Perihal' })).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Maklum balas' }),
    ).toBeVisible()
    await expect(
      canvas.queryByRole('menuitem', { name: 'Muat semula data' }),
    ).toBeNull()
  },
}

export const SettingsOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await waitFor(() => expect(canvas.getByText('Bahasa')).toBeVisible())
    await expect(canvas.getByRole('button', { name: 'Gelap' })).toBeVisible()
    await expect(canvas.getByText('Format masa')).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Muat semula data' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Muat semula aplikasi' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('menuitem', { name: 'Privasi' }),
    ).toBeVisible()
  },
}

export const SwitchTo12Hour: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(canvas.getByRole('button', { name: '12 jam' }))
    await expect(args['onUpdate:timeFormat']).toHaveBeenCalledWith('12h')
  },
}

export const ToggleNotifications: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(
      canvas.getByRole('menuitemcheckbox', { name: 'Hidupkan notifikasi' }),
    )
    await expect(args.onToggleNotifications).toHaveBeenCalledTimes(1)
  },
}

export const ReloadData: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Muat semula data' }),
    )
    await expect(args.onReloadData).toHaveBeenCalledTimes(1)
  },
}

export const ReloadApp: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Muat semula aplikasi' }),
    )
    await expect(args.onReloadApp).toHaveBeenCalledTimes(1)
  },
}

export const OpenInstall: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Pasang aplikasi' }),
    )
    await expect(args.onInstall).toHaveBeenCalledTimes(1)
  },
}

export const InstallHidden: Story = {
  args: { showInstall: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await expect(
      canvas.queryByRole('menuitem', { name: 'Pasang aplikasi' }),
    ).toBeNull()
  },
}

export const OpenYourData: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Data anda' }))
    await expect(args.onYourData).toHaveBeenCalledTimes(1)
  },
}

export const OpenPrivacy: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Privasi' }))
    await expect(args.onPrivacy).toHaveBeenCalledTimes(1)
  },
}

export const ChooseLocale: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.click(canvas.getByRole('menuitemradio', { name: 'English' }))
    await expect(args['onUpdate:locale']).toHaveBeenCalledWith('en')
  },
}

export const Share: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Kongsi waktu sembahyang' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Gambar' }))
    await expect(args.onShare).toHaveBeenCalledWith('image')
  },
}

export const ShareCopied: Story = {
  args: { shareStatus: 'Disalin ke papan klip' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Disalin ke papan klip'),
    ).toBeVisible()
  },
}

export const SelectDistrict: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('radio', { name: 'Tutong' }),
    )
    await expect(args['onUpdate:district']).toHaveBeenCalledWith('tutong')
  },
}

export const OpenDownloads: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Platform lain' }))
    await expect(args.onDownloads).toHaveBeenCalledTimes(1)
  },
}

export const OpenTasbih: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tasbih' }))
    await expect(args.onApp).toHaveBeenCalledWith('tasbih')
  },
}

export const OpenRecitation: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Yasin dan tahlil' }))
    await expect(args.onApp).toHaveBeenCalledWith('recitation')
  },
}

export const OpenDoa: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Doa pilihan' }))
    await expect(args.onApp).toHaveBeenCalledWith('doa')
  },
}

export const OpenAyat: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Cabaran Ayat Al-Quran' }),
    )
    await expect(args.onApp).toHaveBeenCalledWith('ayat')
  },
}

export const OpenPrayerTimes: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Waktu sembahyang' }),
    )
    await expect(args.onApp).toHaveBeenCalledWith('prayerTimes')
  },
}

export const OpenImportantDates: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Hari istimewa' }))
    await expect(args.onApp).toHaveBeenCalledWith('importantDates')
  },
}

export const OpenMissedFasts: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Qadha puasa' }))
    await expect(args.onApp).toHaveBeenCalledWith('missedFasts')
  },
}

export const OpenHelp: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Bantuan' }))
    await expect(args.onHelp).toHaveBeenCalledTimes(1)
  },
}

export const KeyboardArrowOpensMenu: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Menu' })
    button.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Tetapan' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Waktu sembahyang' }),
    ).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Hari istimewa' }),
    ).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Qadha puasa' }),
    ).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Masjid' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Anak bulan' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Gerhana' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Notifikasi' }),
    ).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Tasbih' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Maklum balas' }),
    ).toHaveFocus()
  },
}

export const KeyboardEscapeClosesAndRestoresFocus: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Menu' })
    await userEvent.click(button)
    await waitFor(() => expect(canvas.getByRole('menuitem', { name: 'Tetapan' })).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await expect(button).toHaveFocus()
    await waitFor(() => expect(canvas.queryByRole('menu')).toBeNull())
  },
}

export const KeyboardSettingsBackReturnsToMenu: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Tetapan' }))
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('menuitem', { name: 'Tetapan' })).toHaveFocus()
  },
}

export const UnreadNotifications: Story = {
  args: { hasUnread: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    const item = canvas.getByRole('menuitem', { name: /Notifikasi/ })
    await waitFor(() => expect(item).toBeVisible())
    await expect(item).toHaveTextContent('Ada notifikasi belum dibaca')
  },
}

export const OpenNotifications: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Notifikasi' }))
    await expect(args.onNotifications).toHaveBeenCalledTimes(1)
  },
}

export const OpenAbout: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Perihal' }))
    await expect(args.onAbout).toHaveBeenCalledTimes(1)
  },
}

export const OpenFeedback: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }))
    await userEvent.click(
      canvas.getByRole('menuitem', { name: 'Maklum balas' }),
    )
    await expect(args.onFeedback).toHaveBeenCalledTimes(1)
  },
}

/** Every mini app off the menu: what is left still works by keyboard. */
export const NoMiniApps: Story = {
  args: { apps: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    canvas.getByRole('button', { name: 'Menu' }).focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Notifikasi' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Platform lain' })).toHaveFocus()
    await expect(canvas.queryByRole('menuitem', { name: 'Tasbih' })).toBeNull()
  },
}
