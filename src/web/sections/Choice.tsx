import { CaretDownIcon, CheckIcon } from '@phosphor-icons/react';
import * as Select from '@radix-ui/react-select';

interface Props<T extends string> {
  name: string;
  value: T;
  options: readonly { value: T; text: string }[];
  className: string;
  onChoose: (value: T) => void;
}

export function Choice<T extends string>({ name, value, options, className, onChoose }: Props<T>) {
  return (
    <Select.Root value={value} onValueChange={onChoose}>
      <Select.Trigger className={className} aria-label={name}><Select.Value /><CaretDownIcon weight="bold" size={14} aria-hidden="true" /></Select.Trigger>
      <Select.Portal>
        <Select.Content className="menu" position="popper" sideOffset={6}>
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item key={option.value} value={option.value}>
                <Select.ItemText>{option.text}</Select.ItemText>
                <Select.ItemIndicator><CheckIcon weight="bold" size={15} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
