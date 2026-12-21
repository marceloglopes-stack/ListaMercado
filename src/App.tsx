/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { AppLogo } from './components/AppLogo';
import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';

const ListsScreen = lazy(() =>
  import('./screens/ListsScreen').then((m) => ({ default: m.ListsScreen }))
);
const NewListScreen = lazy(() =>
  import('./screens/NewListScreen').then((m) => ({ default: m.NewListScreen }))
);
const ShoppingScreen = lazy(() =>
  import('./screens/ShoppingScreen').then((m) => ({ default: m.ShoppingScreen }))
);
const CheckoutScreen = lazy(() =>
  import('./screens/CheckoutScreen').then((m) => ({ default: m.CheckoutScreen }))
);
const HistoryScreen = lazy(() =>
  import('./screens/HistoryScreen').then((m) => ({ default: m.HistoryScreen }))
);
const RegistryHubScreen = lazy(() =>
  import('./screens/RegistryHubScreen').then((m) => ({ default: m.RegistryHubScreen }))
);
const ProductsScreen = lazy(() =>
  import('./screens/ProductsScreen').then((m) => ({ default: m.ProductsScreen }))
);
const NewProductScreen = lazy(() =>
  import('./screens/NewProductScreen').then((m) => ({ default: m.NewProductScreen }))
);
const CategoriesScreen = lazy(() =>
  import('./screens/CategoriesScreen').then((m) => ({ default: m.CategoriesScreen }))
);
const NewCategoryScreen = lazy(() =>
  import('./screens/NewCategoryScreen').then((m) => ({ default: m.NewCategoryScreen }))
);
const UnitsScreen = lazy(() =>
  import('./screens/UnitsScreen').then((m) => ({ default: m.UnitsScreen }))
);
const NewUnitScreen = lazy(() =>
  import('./screens/NewUnitScreen').then((m) => ({ default: m.NewUnitScreen }))
);
const PaymentsScreen = lazy(() =>
  import('./screens/PaymentsScreen').then((m) => ({ default: m.PaymentsScreen }))
);
const NewPaymentScreen = lazy(() =>
  import('./screens/NewPaymentScreen').then((m) => ({ default: m.NewPaymentScreen }))
);
const BackupRestoreScreen = lazy(() =>
  import('./screens/BackupRestoreScreen').then((m) => ({ default: m.BackupRestoreScreen }))
);
const AboutScreen = lazy(() =>
  import('./screens/AboutScreen').then((m) => ({ default: m.AboutScreen }))
);

const ScreenFallback: React.FC = () => (
  <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col items-center justify-center gap-gutter-md">
    <AppLogo size={48} className="animate-pulse" />
    <span className="font-label text-label-md text-light-on-surface-variant">
      Carregando tela...
    </span>
  </div>
);

const ScreenRouter: React.FC = () => {
  const { route } = useApp();

  switch (route) {
    case 'lists':
      return <ListsScreen />;
    case 'new-list':
      return <NewListScreen />;
    case 'shopping':
      return <ShoppingScreen />;
    case 'checkout':
      return <CheckoutScreen />;
    case 'history':
      return <HistoryScreen />;
    case 'cadastros':
      return <RegistryHubScreen />;
    case 'products':
      return <ProductsScreen />;
    case 'new-product':
      return <NewProductScreen />;
    case 'categories':
      return <CategoriesScreen />;
    case 'new-category':
      return <NewCategoryScreen />;
    case 'units':
      return <UnitsScreen />;
    case 'new-unit':
      return <NewUnitScreen />;
    case 'payments':
      return <PaymentsScreen />;
    case 'new-payment':
      return <NewPaymentScreen />;
    case 'backup':
      return <BackupRestoreScreen />;
    case 'about':
      return <AboutScreen />;
    default:
      return <ListsScreen />;
  }
};

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <Suspense fallback={<ScreenFallback />}>
          <ScreenRouter />
        </Suspense>
      </AppProvider>
    </ThemeProvider>
  );
}
