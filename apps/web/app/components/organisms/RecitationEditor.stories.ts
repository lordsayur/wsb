import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { RECITATION_TEXTS } from '@wsb/data/recitation'
import { DOA_TEXTS } from '@wsb/data/recitation/doa'
import type { TextContent } from '@wsb/data/recitation/text'
import RecitationEditor from './RecitationEditor.vue'

// specs/yasin-tahlil/spec.md (Editing) — organism: a text, piece by piece.
const contentOf = (blocks: TextContent['blocks']): TextContent => ({ title: {}, hidden: false, blocks })
const doaYasin = contentOf(RECITATION_TEXTS[1]!.blocks)
const jamuan = contentOf(DOA_TEXTS[4]!.blocks)
const A = 'يَآ ٱللَّهُ'
const B = 'يَا كَرِيمُ'
const own: TextContent = { title: { ms: 'Doa Safar' }, hidden: false, blocks: [{ id: 'a', text: A }, { id: 'b', text: B }] }

const meta: Meta<typeof RecitationEditor> = {
  title: 'Organisms/RecitationEditor',
  component: RecitationEditor,
  args: {
    kind: 'part',
    content: doaYasin,
    booklet: doaYasin,
    loadAyahs: async () => Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`3:${i + 1}`, i ? 'ا' : 'الٓمٓ'])),
    onSave: fn(),
    onPublish: fn(),
    onDiscard: fn(),
    onRemove: fn(),
  },
  beforeEach: () => {
    const ask = window.confirm
    window.confirm = () => true
    return () => {
      window.confirm = ask
    }
  },
}
export default meta
type Story = StoryObj<typeof RecitationEditor>
const button = (canvas: ReturnType<typeof within>, name: string) => canvas.getByRole('button', { name })

/** As in the booklet: nothing to save, to publish or to put back. */
export const Booklet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
    for (const name of ['Simpan draf', 'Terbitkan', 'Pulihkan teks buku']) await expect(button(canvas, name)).toBeDisabled()
    await expect(canvas.queryByText('Nama')).toBeNull()
  },
}
export const ChangeAndSave: Story = {
  args: { kind: 'own', content: own, booklet: null, removable: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /كَرِيمُ/ }))
    await userEvent.click(button(canvas, 'Alih ke atas'))
    await userEvent.type(canvas.getByLabelText('Teks'), ' ')
    await userEvent.click(button(canvas, 'Simpan draf'))
    // The piece keeps its id wherever it goes, and the stray space is gone.
    await expect(args.onSave).toHaveBeenCalledWith({ ...own, blocks: [own.blocks[1], own.blocks[0]] })
    await userEvent.click(button(canvas, 'Padam doa'))
    await expect(args.onRemove).toHaveBeenCalled()
  },
}
export const AddVerses: Story = {
  args: { kind: 'own', content: own, booklet: null },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(button(canvas, 'Tambah blok'))
    await userEvent.selectOptions(canvas.getByLabelText('Surah'), '3')
    await waitFor(() => expect(canvas.getByText(/الٓمٓ/)).toBeVisible())
    await userEvent.click(button(canvas, 'Terbitkan'))
    const sent = (args.onPublish as ReturnType<typeof fn>).mock.calls[0]![0] as TextContent
    await expect(sent.blocks[2]).toMatchObject({ passage: { surah: 3, from: 1, to: 200 }, titled: true, basmalah: true })
    await expect(JSON.stringify(sent)).not.toContain('الٓمٓ')
  },
}
/** A reader's own: one name, no draft, and the same blocks. */
export const Personal: Story = {
  args: { kind: 'own', personal: true, content: { title: {}, hidden: false, blocks: [{ id: 'a', text: `${A} ${B}` }] }, booklet: null },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: 'Terbitkan' })).toBeNull()
    await userEvent.click(canvas.getByRole('radio', { name: 'Kata tertentu' }))
    const words = canvasElement.querySelectorAll<HTMLElement>('[data-word]')
    await userEvent.click(words[0]!)
    await userEvent.click(words[1]!)
    await userEvent.click(button(canvas, 'Simpan'))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Beri nama')
    await userEvent.type(canvas.getByLabelText('Nama'), 'Wirid')
    await userEvent.click(button(canvas, 'Simpan'))
    await expect(args.onSave).toHaveBeenCalledWith({
      title: { ms: 'Wirid' },
      hidden: false,
      blocks: [{ id: 'a', text: `${A} ${B}`, repeats: [{ from: 1, to: 2, repeat: 3 }] }],
    })
  },
}
/** What is wrong opens, says why, and goes nowhere. */
export const Refused: Story = {
  args: { kind: 'own', content: { ...own, title: {} }, booklet: null },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(button(canvas, 'Tambah blok'))
    await userEvent.click(canvas.getByRole('radio', { name: 'Teks bebas' }))
    await userEvent.click(button(canvas, 'Simpan draf'))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tulis nama dalam bahasa Melayu.')
    await userEvent.type(canvas.getByLabelText('Melayu'), 'Doa Safar')
    await userEvent.click(button(canvas, 'Simpan draf'))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tulis teks')
    await expect(args.onSave).not.toHaveBeenCalled()
  },
}
export const Preview: Story = {
  args: { kind: 'doa', content: jamuan, booklet: jamuan, hasDraft: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(button(canvas, 'Pratonton'))
    await expect(canvasElement.querySelector('.paper .recitation-text')).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
    await userEvent.click(button(canvas, 'Terbitkan'))
    await expect(args.onPublish).toHaveBeenCalledWith(null)
  },
}
export const RestoreTheBooklet: Story = {
  args: { kind: 'doa', content: contentOf([{ id: 'x', text: A }]), booklet: jamuan },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(button(canvas, 'Pulihkan teks buku'))
    await userEvent.click(button(canvas, 'Simpan draf'))
    await expect(args.onSave).toHaveBeenCalledWith(jamuan)
  },
}
export const Busy: Story = {
  args: { kind: 'doa', content: jamuan, booklet: jamuan, hasDraft: true, busy: true },
  play: async ({ canvasElement }) => {
    await expect(button(within(canvasElement), 'Terbitkan')).toBeDisabled()
  },
}
