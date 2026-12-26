import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { LockKeyhole } from 'lucide-react';
import { Loader } from '@/components/Shared';
import { profileDashboardQuery, profileGamesQuery, profileKeys, toggleProfileFollow } from '@/features/profile/queries';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { useLibrary } from '@/hooks/useLibrary';
import { useI18n } from '@/i18n/useI18n';
import FollowListModal from './FollowListModal';
import { PeriodGameBoard, SimpleGameBoard } from './ProfileGameBoards';
import ProfileGenresModal from './ProfileGenresModal';
import ProfileHeader from './ProfileHeader';
import ProfileOverview from './ProfileOverview';
import { filterYearlyGames } from './profileUtils';
import styles from './Profile.module.css';

type FollowListType = 'followers' | 'following';

export default function Profile() {
  const { tr } = useI18n();
  const { userId } = useParams({ strict: false });
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const dashboardQuery = useQuery(profileDashboardQuery(userId));
  const data = dashboardQuery.data ?? null;

  const isOwnProfile = !userId || !!currentUser && (
    userId.toLowerCase() === currentUser.id.toLowerCase()
    || userId.toLowerCase() === currentUser.username.toLowerCase()
  );

  const currentYear = new Date().getFullYear();
  const [boardPeriod, setBoardPeriod] = useState({ year: currentYear, month: 'all' });
  const [platinumPeriod, setPlatinumPeriod] = useState({ year: currentYear, month: 'all' });
  const [collapsed, setCollapsed] = useState({ playing: false, completed: false, platinum: false, favorites: false });
  const [showGenresModal, setShowGenresModal] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [followModal, setFollowModal] = useState<FollowListType | null>(null);

  // The owner's profile consumes the exact same paginated cache as the library.
  // Public profiles keep their separate endpoint and cache because permissions differ.
  const ownLibrary = useLibrary(currentUser?.id ?? '', showGenresModal && isOwnProfile);
  const publicGamesQuery = useQuery({
    ...profileGamesQuery(userId),
    enabled: showGenresModal && !isOwnProfile,
  });
  const followMutation = useMutation({
    mutationFn: toggleProfileFollow,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.dashboard(userId) }),
  });

  const toggleBoard = (board: keyof typeof collapsed) => {
    setCollapsed((current) => ({ ...current, [board]: !current[board] }));
  };

  const handleFollowToggle = async () => {
    if (!data) return;
    try {
      await followMutation.mutateAsync({ username: data.username, following: !!data.is_following });
      showToast(
        data.is_following
          ? tr('Deixou de seguir o usuário.', 'Unfollowed user.')
          : tr('Seguindo o usuário!', 'Following user!'),
        data.is_following ? 'info' : 'success',
      );
    } catch {
      showToast(tr('Erro ao atualizar status de seguir.', 'Failed to update follow status.'), 'error');
    }
  };

  const closeGenresModal = () => {
    setShowGenresModal(false);
    setSelectedGenre(null);
  };

  if (dashboardQuery.isPending) return <Loader message={tr('Carregando perfil...', 'Loading profile...')} />;

  if (!data) {
    return (
      <div className={styles.container}>
        <section className={styles.privateProfile}>
          <LockKeyhole aria-hidden="true" size={48} />
          <h3>{tr('Perfil Privado', 'Private Profile')}</h3>
          <p>{tr('Este perfil é privado. Você precisa seguir este usuário para visualizar suas atividades e biblioteca.', 'This profile is private. You need to follow this user to view their activity and library.')}</p>
        </section>
      </div>
    );
  }

  const boardGames = filterYearlyGames(data.yearly_games, boardPeriod.year, boardPeriod.month);
  const platinumGames = filterYearlyGames(data.yearly_platinums, platinumPeriod.year, platinumPeriod.month);

  return (
    <div className={styles.container}>
      <ProfileHeader
        data={data}
        isOwnProfile={isOwnProfile}
        isFollowingPending={followMutation.isPending}
        onFollowToggle={handleFollowToggle}
        onOpenFollowers={() => setFollowModal('followers')}
        onOpenFollowing={() => setFollowModal('following')}
      />
      {followModal && <FollowListModal userId={userId || 'me'} type={followModal} onClose={() => setFollowModal(null)} />}
      <ProfileOverview data={data} onOpenGenres={() => setShowGenresModal(true)} />
      <SimpleGameBoard title={tr('Jogos em Andamento (Jogando)', 'Currently Playing')} games={data.playing_games ?? []} emptyMessage={tr('Nenhum jogo em andamento no momento.', 'No games currently being played.')} collapsed={collapsed.playing} onToggle={() => toggleBoard('playing')} />
      <PeriodGameBoard
        title={tr('Painel de Conclusões (Zerados)', 'Completed Games Board')} games={boardGames} groups={data.yearly_games}
        selectedYear={boardPeriod.year} selectedMonth={boardPeriod.month}
        itemLabel={[tr('jogo concluído', 'completed game'), tr('jogos concluídos', 'completed games')]} emptyMessage={tr('Nenhum jogo concluído neste período.', 'No games completed in this period.')}
        collapsed={collapsed.completed} onToggle={() => toggleBoard('completed')}
        onYearChange={(year) => setBoardPeriod({ year, month: 'all' })}
        onMonthChange={(month) => setBoardPeriod((period) => ({ ...period, month }))}
      />
      <PeriodGameBoard
        title={tr('Painel de Conclusões Puras (Platinados)', 'Platinized Games Board')} games={platinumGames} groups={data.yearly_platinums}
        selectedYear={platinumPeriod.year} selectedMonth={platinumPeriod.month}
        itemLabel={[tr('jogo platinado', 'platinized game'), tr('jogos platinados', 'platinized games')]} emptyMessage={tr('Nenhum jogo platinado neste período.', 'No games platinized in this period.')}
        collapsed={collapsed.platinum} onToggle={() => toggleBoard('platinum')}
        onYearChange={(year) => setPlatinumPeriod({ year, month: 'all' })}
        onMonthChange={(month) => setPlatinumPeriod((period) => ({ ...period, month }))}
      />
      <SimpleGameBoard title={tr('Jogos Favoritos', 'Favorite Games')} games={data.favorite_games ?? []} emptyMessage={tr('Nenhum jogo favoritado.', 'No favorite games yet.')} collapsed={collapsed.favorites} onToggle={() => toggleBoard('favorites')} />
      {showGenresModal && (
        <ProfileGenresModal
          gameCount={data.games_count} distribution={data.genre_distribution} selectedGenre={selectedGenre}
          games={isOwnProfile ? ownLibrary.games : (publicGamesQuery.data ?? [])}
          loadingGames={isOwnProfile ? ownLibrary.loading : publicGamesQuery.isPending}
          onSelectGenre={setSelectedGenre} onClose={closeGenresModal}
        />
      )}
    </div>
  );
}
