import { createFileRoute } from '@tanstack/react-router';
import { requireAuth } from '@/app/routeGuards';
import GameBoardPage from '@/pages/GameBoard/GameBoardPage';

export const Route = createFileRoute('/board/$userGameId')({
  beforeLoad: requireAuth,
  component: GameBoardRoute,
});

function GameBoardRoute() {
  const { userGameId } = Route.useParams();
  return <GameBoardPage userGameId={userGameId} />;
}
