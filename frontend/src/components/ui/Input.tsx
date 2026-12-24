import React from 'react';

interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  htmlFor,
  error,
  helperText,
  required,
  children,
}) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink-primary">
        {label}
        {required && <span className="ml-0.5 text-status-error">*</span>}
      </label>
    )}
    {children}
    {error ? (
      <p role="alert" className="text-xs text-status-error">
        {error}
      </p>
    ) : helperText ? (
      <p className="text-xs text-ink-secondary">{helperText}</p>
    ) : null}
  </div>
);

const BASE_INPUT =
  'w-full rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary/70 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, id, required, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || props.name || generatedId;
    return (
      <FieldWrapper label={label} htmlFor={inputId} error={error} helperText={helperText} required={required}>
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${BASE_INPUT} ${error ? 'border-status-error focus:border-status-error focus:ring-red-500/20' : ''} ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, id, required, className = '', children, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || props.name || generatedId;
    return (
      <FieldWrapper label={label} htmlFor={inputId} error={error} helperText={helperText} required={required}>
        <select
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${BASE_INPUT} ${error ? 'border-status-error' : ''} ${className}`}
          {...props}
        >
          {children}
        </select>
      </FieldWrapper>
    );
  }
);
Select.displayName = 'Select';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, id, required, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || props.name || generatedId;
    return (
      <FieldWrapper label={label} htmlFor={inputId} error={error} helperText={helperText} required={required}>
        <textarea
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${BASE_INPUT} min-h-[88px] resize-y ${error ? 'border-status-error' : ''} ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Textarea.displayName = 'Textarea';
