import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut, apiDelete } from '../api';
import { FinanceTransaction } from '../types';
import { showToast } from '../components/Toast';

export interface PaginatedFinance {
  transactions: FinanceTransaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary?: { income: number; expense: number };
}

export function useFinanceTransactions(page = 1, limit = 50, search = '') {
  return useQuery<PaginatedFinance>({
    queryKey: ['finance', page, limit, search],
    queryFn: async () => {
      let url = `/api/finance/transactions?page=${page}&limit=${limit}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      const token = localStorage.getItem('consultio_token');
      return await apiGet(url, token) as PaginatedFinance;
    },
    staleTime: 60000,
  });
}

export function useFinanceMutations() {
  const queryClient = useQueryClient();

  const addTransaction = useMutation({
    mutationFn: async (transaction: Partial<FinanceTransaction>) => {
      const token = localStorage.getItem('consultio_token');
      return await apiPost('/api/finance/transactions', token, transaction);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      showToast('success', 'Transação adicionada!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao adicionar'),
  });

  return { addTransaction };
}
