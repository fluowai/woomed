import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut, apiDelete } from '../api';
import { Appointment } from '../types';
import { showToast } from '../components/Toast';

export interface PaginatedAppointments {
  appointments: Appointment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function useAppointments(page = 1, limit = 50, search = '', date?: string) {
  return useQuery<PaginatedAppointments>({
    queryKey: ['appointments', page, limit, search, date],
    queryFn: async () => {
      let url = date ? `/api/appointments/${date}?page=${page}&limit=${limit}` : `/api/appointments?page=${page}&limit=${limit}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      const token = localStorage.getItem('consultio_token');
      return await apiGet(url, token) as PaginatedAppointments;
    },
    staleTime: 60000,
  });
}

export function useAppointmentMutations() {
  const queryClient = useQueryClient();

  const addAppointment = useMutation({
    mutationFn: async (appointment: Partial<Appointment>) => {
      const token = localStorage.getItem('consultio_token');
      return await apiPost('/api/appointments', token, appointment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('success', 'Agendamento adicionado!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao adicionar'),
  });

  const updateAppointment = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Appointment> }) => {
      const token = localStorage.getItem('consultio_token');
      return await apiPut(`/api/appointments/${id}`, token, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('success', 'Agendamento atualizado!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao atualizar'),
  });

  const deleteAppointment = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('consultio_token');
      return await apiDelete(`/api/appointments/${id}`, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('success', 'Agendamento removido!');
    },
    onError: (err: any) => showToast('error', err.message || 'Erro ao remover'),
  });

  return { addAppointment, updateAppointment, deleteAppointment };
}
