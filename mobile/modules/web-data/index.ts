import {requireOptionalNativeModule} from 'expo';

// What the sites left in the browser of the app (Android and iOS)
type WebDataModule = {
  // cookies, storage and cache of every site: signs out of all of them
  clearAll(): Promise<void>;
};

export default requireOptionalNativeModule<WebDataModule>('WebData');
