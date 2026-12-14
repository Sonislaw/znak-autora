import { describe, expect, it } from 'vitest'
import { normalizeRegistrySearch } from '../../shared/deklaracje'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { emptyAnswers, evaluateProcess, normalizeSearch, possibleRepeatedPart, signature, statement, taskIds, workSchema } from '../../shared/zasady'
import type { Answers } from '../../shared/zasady'

const technical: Answers = { known: 'yes', use: 'yes', creative: 'no', tasks: ['noise'], effect: 'yes' }

describe('Zasady 0.1', () => {
  it('wymaga znanego procesu i świadomej odpowiedzi o braku AI', () => {
    expect(evaluateProcess(emptyAnswers())).toBeNull()
    expect(evaluateProcess({ ...emptyAnswers(), known: 'yes' })).toBeNull()
    expect(evaluateProcess({ ...emptyAnswers(), known: 'yes', use: 'no' })).toEqual({
      type: 'pass', tasks: [], label: 'Bez użycia AI',
    })
    expect(evaluateProcess({ ...technical, known: 'unknown', use: 'no' })?.type).toBe('wait')
  })

  it.each([
    [{ creative: 'yes' }, 'block'],
    [{ tasks: ['other'] }, 'block'],
    [{ tasks: ['future-task'] }, 'block'],
    [{ tasks: ['other', 'unknown'] }, 'wait'],
    [{ tasks: [] }, undefined],
    [{ effect: '' }, undefined],
    [{ effect: 'no' }, 'wait'],
    [{ effect: 'unknown' }, 'wait'],
  ] satisfies [Partial<Answers>, string | undefined][])('decyduje dla %j', (answer, expected) => {
    expect(evaluateProcess({ ...technical, ...answer })?.type).toBe(expected)
  })

  it('zachowuje wszystkie czynności i kolejność formularza w 255 kombinacjach', () => {
    for (let mask = 1; mask < 2 ** taskIds.length; mask++) {
      const tasks = taskIds.filter((_, position) => mask & (1 << position))
      expect(evaluateProcess({ ...technical, tasks: tasks.slice().reverse() })).toEqual({
        type: 'pass', tasks, label: signature(tasks),
      })
    }
    expect(signature(['typos', 'punctuation', 'search']))
      .toBe('AI tylko do poprawy literówek, korekty interpunkcji i wyszukania źródeł')
  })
})

describe('Praca i zakres', () => {
  const valid = { name: 'Łucja', title: 'Las', kind: 'Ilustracja', version: 'wydanie I', extent: 'part', scope: 'rysunki', exclude: 'okładka' }

  it('normalizuje do NFC i odrzuca puste lub powielone pola', () => {
    expect(workSchema.parse({ ...valid, title: '  Jaś   i las ' }).title).toBe('Jaś i las')
    expect(workSchema.safeParse({ ...valid, version: '   ' }).success).toBe(false)
    expect(workSchema.safeParse({ ...valid, exclude: ' RYSUNKI ' }).success).toBe(false)
    expect(workSchema.safeParse({ ...valid, extent: 'unknown' }).success).toBe(false)
    expect(workSchema.parse({ ...valid, extent: 'all' })).toMatchObject({ scope: '', exclude: '' })
  })

  it('umożliwia wyszukiwanie bez polskich znaków', () => {
    expect(normalizeSearch(' ŁÓDŹ i Źródła ')).toBe('lodz i zrodla')
  })

  it('wykrywa część powtórzoną w listach rozdzielonych przecinkiem, średnikiem lub końcem wiersza', () => {
    for (const [scope, exclude, repeated] of [
      ['tekst główny', 'tekst główny, ilustracje i okładka', 'tekst główny'],
      ['tekst główny, zdjęcia', 'ZDJĘCIA, okładka', 'zdjęcia'],
      ['tekst główny; Zdjęcia z pleneru', 'okładka\r\nzdjęcia   Z pleneru', 'Zdjęcia z pleneru'],
    ]) {
      const result = workSchema.safeParse({ ...valid, scope, exclude })
      expect(result.error?.issues).toMatchObject([{
        path: ['exclude'], message: `„${repeated}” pojawia się w obu polach. Zdecyduj, czy ta część należy do deklaracji.`,
      }])
    }
  })

  it('porównuje pełne elementy zakresu i pomija ukryte pola przy całej pracy', () => {
    expect(workSchema.parse({ ...valid, scope: 'tekst rozdziału 1', exclude: 'tekst rozdziału 10, okładka' }))
      .toMatchObject({ scope: 'tekst rozdziału 1', exclude: 'tekst rozdziału 10, okładka' })
    expect(workSchema.parse({ ...valid, scope: 'ilustracje i okładka', exclude: 'okładka' }).scope)
      .toBe('ilustracje i okładka')
    expect(workSchema.parse({ ...valid, extent: 'all', scope: 'x'.repeat(100), exclude: valid.scope }))
      .toMatchObject({ scope: '', exclude: '' })
  })

  it('wskazuje pełne elementy przy samodzielnym spójniku, zachowując decyzję twórcy', () => {
    expect(possibleRepeatedPart({ scope: 'OKŁADKA', exclude: 'ilustracje  i  okładka' })).toBe('OKŁADKA')
    expect(possibleRepeatedPart({ scope: 'Zdjęcia ORAZ Wstęp', exclude: 'rysunki; wstęp' })).toBe('wstęp')
    expect(possibleRepeatedPart({ scope: 'okładka', exclude: 'ilustracje i okładka, okładka' })).toBeUndefined()
    expect(possibleRepeatedPart({ scope: 'Światło i cień', exclude: 'wstęp, ilustracje' })).toBeUndefined()
    expect(possibleRepeatedPart({ scope: 'tekst rozdziału 1', exclude: 'tekst rozdziału 10 oraz okładka' })).toBeUndefined()
    expect(possibleRepeatedPart({ scope: 'reguły', exclude: 'Wstęp orazik reguły' })).toBeUndefined()
    expect(workSchema.parse({ ...valid, scope: 'Światło i cień', exclude: 'wstęp, ilustracje' }).scope)
      .toBe('Światło i cień')
    expect(workSchema.safeParse({ ...valid, scope: 'okładka', exclude: 'ilustracje i okładka' }).success).toBe(true)
    expect(workSchema.safeParse({ ...valid, exclude: ', , ,' }).success).toBe(false)
  })

  it('pokazuje błędy zakresu razem z błędami innych pól', () => {
    const invalid = workSchema.safeParse({ ...valid, kind: '', version: '', scope: '', exclude: '' })
    expect(invalid.success).toBe(false)
    expect(invalid.error?.issues.map(issue => issue.message)).toEqual([
      copy.validation.kind, copy.validation.version, copy.validation.scope, copy.validation.exclude,
    ])
  })

  it('zachowuje poprawną listę czynności bez odmiany danych wpisanych przez twórcę', () => {
    const work = workSchema.parse({ ...valid, name: 'Studio Kredka' })
    expect(statement(work, [])).toBe(copy.statement.nonePart)
    expect(statement(work, ['typos', 'noise'])).toBe(
      'Według mojej wiedzy przy tworzeniu wskazanej części AI użyto wyłącznie do poprawy literówek i redukcji szumu. Efekt każdej czynności został sprawdzony.',
    )
    expect(statement(work, taskIds)).toBe(
      'Według mojej wiedzy przy tworzeniu wskazanej części AI użyto wyłącznie do poprawy literówek, korekty interpunkcji, redukcji szumu, zaznaczenia obszaru do ręcznej edycji, wyszukania źródeł, porządkowania plików, zapisu dyktowanej wypowiedzi i transkrypcji. Efekt każdej czynności został sprawdzony.',
    )
  })
})

describe('Wyszukiwanie w rejestrze', () => {
  it('ujednolica pełne numery z zachowaniem zer wiodących', () => {
    for (const number of [
      'ZA-2026-0001', 'ZA20260001', 'ZA 2026 0001',
      'ZA\u20112026\u20110001', 'ZA\u20102026\u20100001', 'ZA\u20132026\u20130001',
    ]) expect(normalizeRegistrySearch(number)).toBe('za-2026-0001')
  })

  it('pozostawia łączniki w nazwach i niepełnych numerach', () => {
    expect(normalizeRegistrySearch('Kowalska-Nowak')).toBe('kowalska-nowak')
    expect(normalizeRegistrySearch('Głosy–miasta')).toBe('glosy–miasta')
    expect(normalizeRegistrySearch('ZA\u20112026')).toBe('za\u20112026')
  })
})
