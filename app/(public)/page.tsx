import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model';
import { LandingPage } from '@/modules/onboarding/ui/LandingPage';

export default function HomePage() {
  return <LandingPage frameworkCount={METHODOLOGY_FRAMEWORKS.length} />;
}
