export type Locale = 'pt-BR' | 'en';

export const ptBR = {
  // Navigation & Header
  'nav.library': 'Biblioteca',
  'nav.tierlists': 'TierLists',
  'nav.recommendations': 'Recomendações',
  'nav.social': 'Social',
  'nav.admin': 'Admin',
  'nav.viewProfile': 'Ver Perfil',
  'nav.settings': 'Configurações',
  'nav.logout': 'Sair',
  'nav.openMenu': 'Abrir menu de navegação',
  'nav.closeMenu': 'Fechar menu de navegação',
  'nav.patchNotes': 'Abrir notas de atualização',
  'nav.switchLanguage': 'Alterar idioma (PT/EN)',

  // Library
  'library.tab.myGames': 'Meus Jogos',
  'library.tab.search': 'Pesquisar / Adicionar',
  'library.tab.lists': 'Minhas Listas',
  'library.add': 'Adicionar à Biblioteca',
  'library.adding': 'Adicionando...',
  'library.added': ' Adicionado',
  'library.remove': ' Remover da Biblioteca',

  // GameEditModal
  'modal.tab.details': 'Detalhes',
  'modal.tab.sessions': 'Sessões',
  'modal.tab.achievements': 'Conquistas',
  'modal.tab.reviews': 'Avaliações',
  'modal.board': 'Lousa',
  'modal.boardTooltip': 'Abrir lousa digital em nova aba',
  'modal.save': 'Salvar',
  'modal.saving': 'Salvando...',
  'modal.remove': 'Remover da Biblioteca',
  'modal.removing': 'Removendo...',

  // Sessions
  'sessions.registerTitle': 'Registrar Nova Sessão',
  'sessions.editTitle': 'Editar Sessão',
  'sessions.date': 'Data',
  'sessions.hours': 'Horas',
  'sessions.minutes': 'Minutos',
  'sessions.lastRecap': 'Última sessão (onde você parou)',
  'sessions.notesPlaceholder':
    'O que você fez nesta sessão? O que chamou atenção, como se sentiu ou o que quer lembrar para a próxima vez... (suporta Markdown)',
  'sessions.registerBtn': 'Registrar Sessão',
  'sessions.saveChanges': 'Salvar Alterações',
  'sessions.cancel': 'Cancelar',
  'sessions.history': 'Histórico de Sessões',
  'sessions.empty':
    'Nenhuma sessão registrada ainda. Registre sua primeira sessão acima para montar seu diário!',
  'sessions.loading': 'Carregando sessões...',
  'sessions.inDiary': 'no diário',
  'sessions.edit': 'Editar',
  'sessions.delete': 'Excluir',

  // Achievements
  'ach.remaining': 'faltam',
  'ach.base': 'Base',
  'ach.dlc': 'DLC',
  'ach.baseGame': 'Jogo Base',
  'ach.platinumSuggestion': 'Você completou 100% das conquistas do Jogo Base!',
  'ach.markPlatinized': 'Marcar como Platinado',
  'ach.syncSteam': 'Importar / Sincronizar Steam',
  'ach.syncing': 'Sincronizando...',
  'ach.newAchievement': 'Nova Conquista',
  'ach.closeForm': 'Fechar formulário',
  'ach.searchPlaceholder': 'Buscar conquista por nome ou descrição...',
  'ach.filter.all': 'Todas',
  'ach.filter.locked': 'Faltando',
  'ach.filter.unlocked': 'Conquistadas',
  'ach.filter.baseAndDlc': 'Base + DLC',
  'ach.filter.allModes': 'Todos modos',
  'ach.mode.singleplayer': 'Single',
  'ach.mode.coop': 'Co-op',
  'ach.mode.multiplayer': 'Multiplayer',
  'ach.loading': 'Carregando conquistas...',
  'ach.empty': 'Nenhuma conquista cadastrada ainda.',
  'ach.emptyFiltered': 'Nenhuma conquista corresponde aos filtros selecionados.',

  // Recommendations
  'rec.title': 'Para Você',
  'rec.loading': 'Buscando as melhores recomendações para você...',
  'rec.error': 'Erro ao buscar recomendações.',
  'rec.refresh': 'Atualizar recomendações',
  'rec.refreshing': 'Atualizando...',
  'rec.empty':
    'Ainda não temos recomendações suficientes. Adicione mais jogos à sua biblioteca, dê notas e favorite para gerarmos seu perfil!',
  'rec.viewIgdb': 'Ver no IGDB',
  'rec.viewRawg': 'Ver no RAWG',
  'rec.openYoutube': 'Abrir no YouTube',
  'rec.noSynopsis': 'Sem descrição disponível.',
  'rec.unknownYear': 'Ano Desconhecido',
  'rec.added': 'Adicionado',

  // Board
  'board.backLibrary': 'Biblioteca',
  'board.readOnlyAdmin': 'Modo leitura (Admin)',
  'board.saving': 'Salvando...',
  'board.saved': 'Salvo',
  'board.unsaved': 'Alterações pendentes',
  'board.cloudPaused': 'Nuvem pausada',
  'board.saveError': 'Erro ao salvar',
  'board.save': 'Salvar',
  'board.export': 'Exportar',
  'board.import': 'Importar',
  'board.loading': 'Carregando lousa digital...',

  // Settings
  'settings.title': 'Configurações de Conta',
  'settings.language': 'Idioma do site',
  'settings.publicProfile': 'Tornar meu perfil público',
  'settings.publicSessions': 'Permitir que outros usuários vejam minhas sessões',
  'settings.publicAchievements': 'Permitir que outros usuários vejam minhas conquistas',
  'settings.boardsPrivateHint': 'Suas lousas digitais permanecem sempre privadas.',
  'settings.saveChanges': 'Salvar Alterações',
  'settings.saving': 'Salvando...',

  // Admin
  'admin.title': 'Painel Administrativo',
  'admin.inspect': 'Inspecionar',
  'admin.openProfile': 'Abrir Perfil',
  'admin.openBoard': 'Abrir Lousa',
  'admin.open': 'Abrir',
  'admin.public': 'Pública',
  'admin.private': 'Privada',
} as const;

export type TranslationKey = keyof typeof ptBR;

export const en: Record<TranslationKey, string> = {
  // Navigation & Header
  'nav.library': 'Library',
  'nav.tierlists': 'TierLists',
  'nav.recommendations': 'Recommendations',
  'nav.social': 'Social',
  'nav.admin': 'Admin',
  'nav.viewProfile': 'View Profile',
  'nav.settings': 'Settings',
  'nav.logout': 'Log out',
  'nav.openMenu': 'Open navigation menu',
  'nav.closeMenu': 'Close navigation menu',
  'nav.patchNotes': 'Open patch notes',
  'nav.switchLanguage': 'Switch language (PT/EN)',

  // Library
  'library.tab.myGames': 'My Games',
  'library.tab.search': 'Search / Add',
  'library.tab.lists': 'My Lists',
  'library.add': 'Add to Library',
  'library.adding': 'Adding...',
  'library.added': ' Added',
  'library.remove': ' Remove from Library',

  // GameEditModal
  'modal.tab.details': 'Details',
  'modal.tab.sessions': 'Sessions',
  'modal.tab.achievements': 'Achievements',
  'modal.tab.reviews': 'Reviews',
  'modal.board': 'Board',
  'modal.boardTooltip': 'Open digital whiteboard in a new tab',
  'modal.save': 'Save',
  'modal.saving': 'Saving...',
  'modal.remove': 'Remove from Library',
  'modal.removing': 'Removing...',

  // Sessions
  'sessions.registerTitle': 'Log New Session',
  'sessions.editTitle': 'Edit Session',
  'sessions.date': 'Date',
  'sessions.hours': 'Hours',
  'sessions.minutes': 'Minutes',
  'sessions.lastRecap': 'Last session (where you left off)',
  'sessions.notesPlaceholder':
    'What did you do in this session? What stood out, how did you feel, or what do you want to remember next time... (Markdown supported)',
  'sessions.registerBtn': 'Log Session',
  'sessions.saveChanges': 'Save Changes',
  'sessions.cancel': 'Cancel',
  'sessions.history': 'Session History',
  'sessions.empty':
    'No sessions logged yet. Log your first session above to start your gaming diary!',
  'sessions.loading': 'Loading sessions...',
  'sessions.inDiary': 'in diary',
  'sessions.edit': 'Edit',
  'sessions.delete': 'Delete',

  // Achievements
  'ach.remaining': 'left',
  'ach.base': 'Base',
  'ach.dlc': 'DLC',
  'ach.baseGame': 'Base Game',
  'ach.platinumSuggestion': 'You completed 100% of the Base Game achievements!',
  'ach.markPlatinized': 'Mark as Platinized',
  'ach.syncSteam': 'Import / Sync Steam',
  'ach.syncing': 'Syncing...',
  'ach.newAchievement': 'New Achievement',
  'ach.closeForm': 'Close form',
  'ach.searchPlaceholder': 'Search achievement by name or description...',
  'ach.filter.all': 'All',
  'ach.filter.locked': 'Missing',
  'ach.filter.unlocked': 'Unlocked',
  'ach.filter.baseAndDlc': 'Base + DLC',
  'ach.filter.allModes': 'All modes',
  'ach.mode.singleplayer': 'Single',
  'ach.mode.coop': 'Co-op',
  'ach.mode.multiplayer': 'Multiplayer',
  'ach.loading': 'Loading achievements...',
  'ach.empty': 'No achievements added yet.',
  'ach.emptyFiltered': 'No achievements match the selected filters.',

  // Recommendations
  'rec.title': 'For You',
  'rec.loading': 'Finding the best recommendations for you...',
  'rec.error': 'Failed to load recommendations.',
  'rec.refresh': 'Refresh recommendations',
  'rec.refreshing': 'Refreshing...',
  'rec.empty':
    'Not enough recommendations yet. Add more games to your library, rate and favorite them to build your profile!',
  'rec.viewIgdb': 'View on IGDB',
  'rec.viewRawg': 'View on RAWG',
  'rec.openYoutube': 'Open on YouTube',
  'rec.noSynopsis': 'No description available.',
  'rec.unknownYear': 'Unknown Year',
  'rec.added': 'Added',

  // Board
  'board.backLibrary': 'Library',
  'board.readOnlyAdmin': 'Read-only mode (Admin)',
  'board.saving': 'Saving...',
  'board.saved': 'Saved',
  'board.unsaved': 'Unsaved changes',
  'board.cloudPaused': 'Cloud paused',
  'board.saveError': 'Save error',
  'board.save': 'Save',
  'board.export': 'Export',
  'board.import': 'Import',
  'board.loading': 'Loading digital whiteboard...',

  // Settings
  'settings.title': 'Account Settings',
  'settings.language': 'Site language',
  'settings.publicProfile': 'Make my profile public',
  'settings.publicSessions': 'Allow other users to view my sessions',
  'settings.publicAchievements': 'Allow other users to view my achievements',
  'settings.boardsPrivateHint': 'Your digital whiteboards always remain private.',
  'settings.saveChanges': 'Save Changes',
  'settings.saving': 'Saving...',

  // Admin
  'admin.title': 'Admin Panel',
  'admin.inspect': 'Inspect',
  'admin.openProfile': 'Open Profile',
  'admin.openBoard': 'Open Board',
  'admin.open': 'Open',
  'admin.public': 'Public',
  'admin.private': 'Private',
};

export const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  'pt-BR': ptBR,
  en,
};
