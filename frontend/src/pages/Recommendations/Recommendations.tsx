import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import RecommendationCarousel from '@/components/RecommendationCarousel/RecommendationCarousel';
import { Button, Loader } from '@/components/Shared';
import {
  fetchRecommendations,
  recommendationKeys,
  recommendationsQuery,
} from '@/features/recommendations/queries';
import { useToast } from '@/hooks/useToast';
import styles from './Recommendations.module.css';

export default function Recommendations() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { data: categories = [], isPending, isError } = useQuery(recommendationsQuery());

  const refreshMutation = useMutation({
    mutationFn: () => fetchRecommendations(true),
    onSuccess: (freshCategories) => {
      queryClient.setQueryData(recommendationKeys.mine(), freshCategories);
      showToast('Recomendações atualizadas!', 'success');
    },
    onError: () => {
      showToast('Não foi possível atualizar as recomendações agora.', 'error');
    },
  });

  if (isPending) {
    return <Loader message="Buscando as melhores recomendações para você..." minHeight="80vh" />;
  }

  if (isError) return <p className={styles.page}>Erro ao buscar recomendações.</p>;

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Para Você</h1>
        {categories.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
          >
            <RefreshCw
              aria-hidden="true"
              size={15}
              className={refreshMutation.isPending ? styles.spinning : undefined}
            />
            {refreshMutation.isPending ? 'Atualizando...' : 'Atualizar recomendações'}
          </Button>
        )}
      </div>

      {categories.length === 0 ? (
        <p>Ainda não temos recomendações suficientes. Adicione mais jogos à sua biblioteca, dê notas e favorite para gerarmos seu perfil!</p>
      ) : (
        categories.map((category, index) => (
          <RecommendationCarousel
            key={`${category.title}-${index}`}
            title={category.title}
            games={category.games}
          />
        ))
      )}
    </div>
  );
}
