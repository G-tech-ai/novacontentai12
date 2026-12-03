import React, { createContext, useContext, useState, useEffect } from 'react';
import { BusinessBlueprint, BusinessProfile } from '../types/business';
import { safeStorage } from '../utils/safeStorage';

interface BrandContextType {
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  setBlueprint: (bp: BusinessBlueprint | null) => void;
  setProfile: (p: BusinessProfile | null) => void;
  updateBlueprintField: (field: keyof BusinessBlueprint, value: any) => void;
}

const defaultBlueprint: BusinessBlueprint = {
  businessName: 'My Brand',
  niche: 'Digital Products & B2B Services',
  targetAudience: 'Founders, Marketers, and Growing Teams',
  coreOffer: 'Describe your core offer and primary customer outcome',
  pricePoint: '',
  differentiators: [
    'Clean Standalone HTML5 Export',
    'Shared Brand DNA & Design Tokens',
    'Coordinated Multi-Channel Campaign Assets',
    'Direct-Response Copy Frameworks'
  ],
  brandColors: {
    primary: '#1D4ED8',
    secondary: '#141413',
    accent: '#059669',
    background: '#FCFBF9',
    text: '#141413'
  },
  brandTone: 'Clear, Direct, and Trustworthy',
  primaryCta: 'Get Started Free'
};

const defaultProfile: BusinessProfile = {
  businessName: 'My Brand',
  industry: 'B2B SaaS & Digital Services',
  businessType: 'Software / Services',
  preferredTone: 'Clear & Direct',
  targetAudience: 'Founders, Marketers, and Growing Teams',
  primaryMarket: 'Global',
  websiteUrl: '',
  email: ''
};

const BrandContext = createContext<BrandContextType | undefined>(undefined);

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [blueprint, setBlueprintState] = useState<BusinessBlueprint | null>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_blueprint');
      return saved ? JSON.parse(saved) : defaultBlueprint;
    } catch {
      return defaultBlueprint;
    }
  });

  const [profile, setProfileState] = useState<BusinessProfile | null>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_profile');
      return saved ? JSON.parse(saved) : defaultProfile;
    } catch {
      return defaultProfile;
    }
  });

  const setBlueprint = (bp: BusinessBlueprint | null) => {
    setBlueprintState(bp);
    if (bp) {
      safeStorage.setItem('novacontent_blueprint', JSON.stringify(bp));
    }
  };

  const setProfile = (p: BusinessProfile | null) => {
    setProfileState(p);
    if (p) {
      safeStorage.setItem('novacontent_profile', JSON.stringify(p));
    }
  };

  const updateBlueprintField = (field: keyof BusinessBlueprint, value: any) => {
    setBlueprintState(prev => {
      const updated = { ...(prev || defaultBlueprint), [field]: value };
      safeStorage.setItem('novacontent_blueprint', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <BrandContext.Provider
      value={{
        blueprint,
        profile,
        setBlueprint,
        setProfile,
        updateBlueprintField
      }}
    >
      {children}
    </BrandContext.Provider>
  );
};

export const useBrandContext = () => {
  const context = useContext(BrandContext);
  if (!context) {
    throw new Error('useBrandContext must be used within a BrandProvider');
  }
  return context;
};
