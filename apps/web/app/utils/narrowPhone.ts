// specs/web/spec.md — for stories: a 320px phone whose date and time inputs are wide by
// themselves, as an iPhone's are. The app's own styles must still make them fit.
import { expect } from '@storybook/test'

export const onNarrowPhone = () => ({
  template: `<div class="narrow-phone" style="inline-size: 296px">
    <component is="style">*{box-sizing:border-box} input{min-inline-size:24rem}</component>
    <story />
  </div>`,
})

export async function expectDatesFit(canvasElement: HTMLElement) {
  const phone = canvasElement.querySelector<HTMLElement>('.narrow-phone')!
  const inputs = [...phone.querySelectorAll<HTMLElement>('[type="date"], [type="time"]')]
  await expect(inputs.length).toBeGreaterThan(1)
  for (const input of inputs) {
    const column = input.closest('.field')!.getBoundingClientRect()
    await expect(input.getBoundingClientRect().width).toBeLessThanOrEqual(column.width + 0.5)
    await expect(column.right).toBeLessThanOrEqual(phone.getBoundingClientRect().right + 0.5)
  }
}
