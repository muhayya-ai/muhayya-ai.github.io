import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import i18next from 'i18next'

const ar = JSON.parse(await readFile(new URL('./ar.json', import.meta.url), 'utf8'))
const en = JSON.parse(await readFile(new URL('./en.json', import.meta.url), 'utf8'))
const i18n = i18next.createInstance()
await i18n.init({ resources: { ar: { translation: ar }, en: { translation: en } }, fallbackLng: 'ar' })

test('help category question counts use localized plural forms', () => {
  const cases = {
    ar: [
      [0, 'لا توجد أسئلة'], [1, 'سؤال واحد'], [2, 'سؤالان'],
      [3, '٣ أسئلة'], [10, '١٠ أسئلة'], [11, '١١ سؤالًا'],
      [99, '٩٩ سؤالًا'], [100, '١٠٠ سؤال'], [101, '١٠١ سؤال'],
      [102, '١٠٢ سؤال'], [103, '١٠٣ أسئلة'], [111, '١١١ سؤالًا'],
      [1000, '١٬٠٠٠ سؤال'], [1003, '١٬٠٠٣ أسئلة'],
    ],
    en: [[0, '0 questions'], [1, '1 question'], [2, '2 questions'], [5, '5 questions']],
  }
  for (const [lng, values] of Object.entries(cases)) {
    for (const [count, expected] of values) {
      assert.equal(i18n.t('help.questionCount', { lng, count }), expected, `${lng}: ${count}`)
    }
  }
})
