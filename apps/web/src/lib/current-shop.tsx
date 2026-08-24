import type { CrmContext } from '@flower-platform/api-client';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { apiClient } from './api-client';

const CurrentShopContext = createContext<CrmContext | null>(null);

export function CurrentShopProvider({ children }: { children: ReactNode }) {
  const contextQuery = useQuery({
    queryKey: ['crm-context'],
    queryFn: () => apiClient.crmAdmin.getContext(),
    retry: false,
  });

  if (contextQuery.isLoading) {
    return (
      <main className="min-h-screen bg-[#cbd9ce] p-6 text-sm text-ink-600">
        CRM yuklanmoqda...
      </main>
    );
  }

  if (contextQuery.isError || !contextQuery.data) {
    return (
      <main className="min-h-screen bg-[#cbd9ce] p-6 text-sm text-petal-700">
        CRM kontekstini yuklab bo'lmadi.
      </main>
    );
  }

  return (
    <CurrentShopContext.Provider value={contextQuery.data}>{children}</CurrentShopContext.Provider>
  );
}

export function useCurrentShop() {
  const context = useContext(CurrentShopContext);

  if (!context) {
    throw new Error('useCurrentShop must be used inside CurrentShopProvider.');
  }

  return context;
}
