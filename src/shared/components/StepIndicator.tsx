import { cn } from '../utils/cn';

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  labels: string[];
}

export function StepIndicator({ currentStep, totalSteps, labels }: StepIndicatorProps) {
  return (
    <div className="flex items-start justify-center">
      {Array.from({ length: totalSteps }, (_, index) => (
        <div key={index} className="flex items-start">
          {/* Dot + label column */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'rounded-full transition-all duration-300',
                index < currentStep && 'h-2 w-2 bg-accent',
                index === currentStep && 'h-2.5 w-2.5 bg-white',
                index > currentStep && 'h-2 w-2 bg-white/20',
              )}
            />
            {labels[index] && <span className="mt-2 text-xs whitespace-nowrap text-text-muted">{labels[index]}</span>}
          </div>

          {/* Connecting line */}
          {index < totalSteps - 1 && (
            <div
              className={cn(
                'mt-[5px] h-px w-10 transition-colors duration-300',
                index < currentStep ? 'bg-accent' : 'bg-white/10',
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
}
