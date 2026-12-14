import type { Declaration } from './deklaracje'
import { profiles } from './profiles'
import { confirmationText, RULES_VERSION, signature, statement, workSchema } from './zasady'
import type { TaskId, Work } from './zasady'

type Example = [
  serial: number, name: string, title: string, kind: Work['kind'], version: string, tasks: TaskId[],
  scope?: string, exclude?: string,
]

const code = profiles.code.example
const graphic = profiles.graphic.example
const registryExamples: Example[] = [
  [1, 'Anna Wydma', 'Latarnia na wydmie', 'Książka', 'wydanie I', [], 'tekst główny', 'ilustracje i okładka'],
  [2, 'Marta Lewandowska', 'Portrety z pracowni', 'Fotografia', 'kadr 07', ['noise']],
  [4, 'Studio Kredka', 'Las o poranku', 'Ilustracja', 'wydanie I', []],
  [7, 'Hanna Zielińska', 'Wędrówki po Kaszubach', 'Tekst', 'wersja 3', ['search', 'typos']],
  [10, code.name, code.title, profiles.code.kind, code.version, []],
  [11, graphic.name, graphic.title, profiles.graphic.kind, graphic.version, ['mask']],
]

const archivedExamples: Example[] = [
  [3, 'Piotr Adamski', 'Głosy miasta', 'Podcast', 'odcinek 5', ['transcribe', 'punctuation'], 'napisy', 'nagranie i muzyka'],
  [5, 'Ewa Sienkiewicz', 'Ostatni szkutnicy', 'Film', 'montaż 2', ['noise']],
  [6, 'Tomasz Wrona', 'Miasto o świcie', 'Muzyka', 'wersja studyjna', []],
  [8, 'Pracownia Glina i Ogień', 'Ziemia i popiół', 'Rękodzieło', 'seria jesienna', []],
  [9, 'Michał Ostrowski', 'Po drugiej stronie', 'Fotografia', 'kadr 12', ['mask']],
]

function demoDeclaration([serial, name, title, kind, version, tasks, scope, exclude]: Example): Declaration {
  const work = workSchema.parse({ name, title, kind, version, extent: scope ? 'part' : 'all', scope, exclude })
  return {
    ...work,
    number: `ZA-2026-${String(serial).padStart(4, '0')}`,
    issuedAt: new Date(Date.UTC(2026, 10, 24 - serial, 12)).toISOString(),
    status: 'active',
    rulesVersion: RULES_VERSION,
    signature: signature(tasks),
    statement: statement(work, tasks),
    confirmation: confirmationText,
    replacement: null,
    demo: true,
    tasks,
  }
}

export const demoRegistryDeclarations = registryExamples.map(demoDeclaration)
export const demoDeclarations = [...demoRegistryDeclarations, ...archivedExamples.map(demoDeclaration)]
