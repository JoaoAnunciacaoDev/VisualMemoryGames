import { createFileRoute } from '@tanstack/react-router';
import { requireAuth } from '@/app/routeGuards';
import GameBoardRoutePage from '@/pages/GameBoard/GameBoardRoutePage';

export const Route = createFileRoute('/board/$userGameId')({
  beforeLoad: requireAuth,
  component: GameBoardRoutePage,
});
