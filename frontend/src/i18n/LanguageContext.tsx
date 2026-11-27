import React, { createContext, useContext } from 'react';
import {
  LocalizedMedicineText,
  getLocalizedMedicine,
  getLocalizedMedicineById,
} from './medicineLocalization';
import { LanguageCode, TranslationKey, t } from './translations';

interface LanguageContextValue {
  language: LanguageCode;
  t: (key: TranslationKey) => string;
  localizeMed: (med: {
    medicineId: string;
    name: string;
    dosageForm?: string;
    unit?: string;
  }) => LocalizedMedicineText;
  localizeMedById: (
    medicineId: string,
    fallbackName: string,
    fallbackUnit?: string,
    fallbackForm?: string,
  ) => LocalizedMedicineText;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  t: (key) => t('en', key),
  localizeMed: (med) => getLocalizedMedicine(med, 'en'),
  localizeMedById: (id, name, unit, form) =>
    getLocalizedMedicineById(id, name, 'en', unit, form),
});

export const LanguageProvider: React.FC<{
  language: LanguageCode;
  children: React.ReactNode;
}> = ({ language, children }) => {
  const value: LanguageContextValue = {
    language,
    t: (key) => t(language, key),
    localizeMed: (med) => getLocalizedMedicine(med, language),
    localizeMedById: (id, name, unit, form) =>
      getLocalizedMedicineById(id, name, language, unit, form),
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
