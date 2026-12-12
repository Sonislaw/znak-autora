import type { Declaration } from './deklaracje'
import { confirmationText, RULES_VERSION, signature, statement, workSchema } from './zasady'
import type { TaskId, Work } from './zasady'

const examples: [string, string, Work['kind'], string, TaskId[], string?, string?][] = [
  ['Anna Wydma', 'Latarnia na wydmie', 'Książka', 'wydanie I', [], 'tekst główny', 'ilustracje i okładka'],
  ['Marta Lewandowska', 'Portrety z pracowni', 'Fotografia', 'kadr 07', ['noise']],
  ['Piotr Adamski', 'Głosy miasta', 'Podcast', 'odcinek 5', ['transcribe', 'punctuation'], 'napisy', 'nagranie i muzyka'],
  ['Studio Kredka', 'Las o poranku', 'Ilustracja', 'wydanie I', []],
  ['Ewa Sienkiewicz', 'Ostatni szkutnicy', 'Film', 'montaż 2', ['noise']],
  ['Tomasz Wrona', 'Miasto o świcie', 'Muzyka', 'wersja studyjna', []],
  ['Hanna Zielińska', 'Wędrówki po Kaszubach', 'Tekst', 'wersja 3', ['search', 'typos']],
  ['Pracownia Glina i Ogień', 'Ziemia i popiół', 'Rękodzieło', 'seria jesienna', []],
  ['Michał Ostrowski', 'Po drugiej stronie', 'Fotografia', 'kadr 12', ['mask']],
]

export const demoDeclarations: Declaration[] = examples.map(([name, title, kind, version, tasks, scope, exclude], index) => {
  const work = workSchema.parse({ name, title, kind, version, extent: scope ? 'part' : 'all', scope, exclude })
  return {
    ...work,
    number: `ZA-2026-${String(index + 1).padStart(4, '0')}`,
    issuedAt: `2026-11-${23 - index}T12:00:00Z`,
    status: 'active',
    rulesVersion: RULES_VERSION,
    signature: signature(tasks),
    statement: statement(work, tasks),
    confirmation: confirmationText,
    replacement: null,
    demo: true,
    tasks,
  }
})
