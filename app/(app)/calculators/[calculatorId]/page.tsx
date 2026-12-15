import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CalculatorPage } from '@/modules/methodology/ui/calculators/CalculatorPage';
import { CALCULATOR_IDS, getFrameworkById } from '@/modules/methodology/model/methodology-frameworks';

interface Props {
  params: Promise<{ calculatorId: string }>;
}

/** The framework behind a calculator id, or undefined for one with no calculator. */
function calculatorFramework(id: string) {
  return CALCULATOR_IDS.has(id) ? getFrameworkById(id) : undefined;
}

export async function generateStaticParams() {
  return [...CALCULATOR_IDS].map((calculatorId) => ({ calculatorId }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const framework = calculatorFramework((await params).calculatorId);
  if (!framework) return { title: 'Not Found | PrismOS' };
  return { title: `${framework.shortName} Calculator | PrismOS`, description: framework.description };
}

export default async function CalculatorRoute({ params }: Props) {
  const framework = calculatorFramework((await params).calculatorId);
  if (!framework) notFound();
  return <CalculatorPage framework={framework} />;
}
