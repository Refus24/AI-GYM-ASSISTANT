// All styles under one name. Each file holds the styles of one area of the app.
import { base } from './base';
import { buttons } from './buttons';
import { controls } from './controls';
import { nutrition } from './nutrition';
import { onboarding } from './onboarding';
import { profile } from './profile';
import { progress } from './progress';
import { splash } from './splash';
import { tabs } from './tabs';
import { workout } from './workout';

export const styles = {
  ...base,
  ...workout,
  ...buttons,
  ...progress,
  ...nutrition,
  ...profile,
  ...controls,
  ...onboarding,
  ...tabs,
  ...splash,
};
