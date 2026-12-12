import { describe, expect, it } from 'vitest'
import copy from '../../shared/teksty-pl.json' with { type: 'json' }
import { emptyAnswers, evaluateProcess, normalizeSearch, signature, statement, taskIds, workSchema } from '../../shared/zasady'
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
