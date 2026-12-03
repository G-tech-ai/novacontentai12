import React, { useState } from 'react';
import { ProductStudioView } from './ProductStudioView';
import { StorefrontStudioView } from './StorefrontStudioView';
import { storeStudioService } from '../../services/storeStudioService';
import { StoreConfig } from '../../types/storeStudio';

interface StoreAndProductsRootViewProps {
  isDark?: boolean;
  initialMode?: 'product_studio' | 'storefront_studio';
}

export const StoreAndProductsRootView: React.FC<StoreAndProductsRootViewProps> = ({
  isDark = false,
  initialMode = 'product_studio'
}) => {
  const [mode, setMode] = useState<'product_studio' | 'storefront_studio'>(initialMode);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => storeStudioService.getStoreConfig());

  return (
    <div className="w-full">
      {mode === 'product_studio' ? (
        <ProductStudioView
          isDark={isDark}
          storeConfig={storeConfig}
          onOpenStorefrontStudio={() => setMode('storefront_studio')}
        />
      ) : (
        <StorefrontStudioView
          isDark={isDark}
          onOpenProductStudio={() => setMode('product_studio')}
        />
      )}
    </div>
  );
};
