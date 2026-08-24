import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut, apiDelete } from '../api';
import { Patient } from '../types';
import { showToast } from '../components/Toast';

export interface PaginatedPatients {
  patients: Patient[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function usePatients(page = 1, limit = 50, search = '') {
  return useQuery<PaginatedPatients>({
    queryKey: ['patients', page, limit, search],
    queryFn: async () => {
      let url = `/api/patients?page=${page}&limit=${limit}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      const token = localStorage.getItem('consultio_token');
      return await apiGet(url, token) as PaginatedPatients;
    },
    staleTime: 60000,
  });
}

export function usePatientMutations() {
  const queryClient = useQueryClient();

  const addPatient = useMutation({
    mutationFn: async (patient: Partial<Patient>) => {
      const token = localStorage.getItem('consultio_token');
      return await apiPost('/api/patients', token, patient);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      showToast('success', 'Paciente adicionado com sucesso!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao adicionar'),
  });

  const updatePatient = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Patient> }) => {
      const token = localStorage.getItem('consultio_token');
      return await apiPut(`/api/patients/${id}`, token, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      showToast('success', 'Paciente atualizado!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao atualizar'),
  });

  const deletePatient = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('consultio_token');
      return await apiDelete(`/api/patients/${id}`, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      showToast('success', 'Paciente removido!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao remover'),
  });

  return { addPatient, updatePatient, deletePatient };
}
