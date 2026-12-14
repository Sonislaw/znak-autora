export function archivedFilm(project: string) {
  const index = project === 'mobile' ? 2 : 1
  return {
    attempt: `00000000-0000-4000-8000-00000000000${index}`,
    work: {
      name: 'Łucja Wydma', title: `Archiwalny film ${project}`, kind: 'Film',
      version: 'montaż 1', extent: 'all', scope: '', exclude: '',
    },
    answers: { known: 'yes', use: 'no', creative: '', tasks: [], effect: '' },
    confirmed: true,
  }
}
