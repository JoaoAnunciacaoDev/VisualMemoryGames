import { useParams } from '@tanstack/react-router';
import GameBoardPage from './GameBoardPage';

export default function GameBoardRoutePage() {
  const { userGameId = '' } = useParams({ strict: false }) as { userGameId?: string };
  return <GameBoardPage userGameId={userGameId} />;
}
