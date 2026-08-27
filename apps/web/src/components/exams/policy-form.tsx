'use client';

import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  EXIT_BEHAVIOR_LABELS,
  EXIT_BEHAVIORS,
  type ExamPolicy,
  type ExitBehavior,
} from '@/lib/types';

export interface PolicyFormValue {
  presetId: string;
  name: string;
  restrictCopyPaste: boolean;
  restrictPrinting: boolean;
  restrictExternalNavigation: boolean;
  restrictApplicationSwitching: boolean;
  restrictScreenCapture: boolean;
  webcamRequired: boolean;
  monitoringEnabled: boolean;
  authorizedExitBehavior: ExitBehavior;
  maxMonitors: number;
  blockExternalStorage: boolean;
  deviceCheckRequired: boolean;
}

export function defaultPolicyValue(): PolicyFormValue {
  return {
    presetId: '',
    name: '',
    restrictCopyPaste: false,
    restrictPrinting: false,
    restrictExternalNavigation: false,
    restrictApplicationSwitching: false,
    restrictScreenCapture: false,
    webcamRequired: false,
    monitoringEnabled: false,
    authorizedExitBehavior: 'SUBMIT',
    maxMonitors: 1,
    blockExternalStorage: false,
    deviceCheckRequired: false,
  };
}

type BooleanKey = Exclude<
  keyof PolicyFormValue,
  'presetId' | 'name' | 'authorizedExitBehavior' | 'maxMonitors'
>;

const BOOLEAN_FIELDS: { key: BooleanKey; label: string; hint: string }[] = [
  { key: 'restrictCopyPaste', label: 'Block copy/paste', hint: 'Prevent copying content out of the exam.' },
  { key: 'restrictPrinting', label: 'Block printing', hint: 'Prevent printing exam content.' },
  { key: 'restrictExternalNavigation', label: 'Block external navigation', hint: 'Prevent navigating away from the exam.' },
  { key: 'restrictApplicationSwitching', label: 'Block application switching', hint: 'Restrict switching to other apps.' },
  { key: 'restrictScreenCapture', label: 'Block screen capture', hint: 'Restrict screenshots and screen sharing.' },
  { key: 'webcamRequired', label: 'Require webcam', hint: 'Require a working webcam to start.' },
  { key: 'monitoringEnabled', label: 'Enable monitoring', hint: 'Record allowed monitoring events during the exam.' },
  { key: 'deviceCheckRequired', label: 'Require device check', hint: 'Run a pre-exam check (monitors + storage) before launching.' },
  { key: 'blockExternalStorage', label: 'Block external storage', hint: 'Refuse to start if a USB/removable drive is detected.' },
];

export interface PolicyFormProps {
  presets: ExamPolicy[];
  value: PolicyFormValue;
  onChange: (value: PolicyFormValue) => void;
  readOnly?: boolean;
}

export function PolicyForm({ presets, value, onChange, readOnly }: PolicyFormProps) {
  function update<K extends keyof PolicyFormValue>(key: K, next: PolicyFormValue[K]) {
    onChange({ ...value, [key]: next });
  }

  function applyPreset(presetId: string) {
    const preset = presets.find((item) => item.id === presetId);
    if (!preset) {
      onChange({ ...value, presetId: '', name: '' });
      return;
    }
    onChange({
      presetId: preset.id,
      name: preset.name,
      restrictCopyPaste: preset.restrictCopyPaste,
      restrictPrinting: preset.restrictPrinting,
      restrictExternalNavigation: preset.restrictExternalNavigation,
      restrictApplicationSwitching: preset.restrictApplicationSwitching,
      restrictScreenCapture: preset.restrictScreenCapture,
      webcamRequired: preset.webcamRequired,
      monitoringEnabled: preset.monitoringEnabled,
      authorizedExitBehavior: preset.authorizedExitBehavior,
      maxMonitors: preset.maxMonitors,
      blockExternalStorage: preset.blockExternalStorage,
      deviceCheckRequired: preset.deviceCheckRequired,
    });
  }

  return (
    <div className="space-y-5">
      <div className="max-w-sm">
        <Label htmlFor="policy-preset">Start from preset</Label>
        <Select
          id="policy-preset"
          disabled={readOnly}
          value={value.presetId}
          onChange={(event) => applyPreset(event.target.value)}
        >
          <option value="">Custom policy</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="max-w-sm">
        <Label htmlFor="policy-name">Policy name (optional)</Label>
        <Input
          id="policy-name"
          disabled={readOnly}
          value={value.name}
          onChange={(event) => update('name', event.target.value)}
          placeholder="e.g. Standard lockdown"
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">
          Restrictions
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {BOOLEAN_FIELDS.map((field) => (
            <label
              key={field.key}
              className="flex items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5"
            >
              <input
                type="checkbox"
                disabled={readOnly}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
                checked={value[field.key]}
                onChange={(event) => update(field.key, event.target.checked)}
              />
              <span>
                <span className="block text-sm font-medium text-slate-800">
                  {field.label}
                </span>
                <span className="block text-xs text-slate-500">{field.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="max-w-sm">
        <Label htmlFor="max-monitors">Maximum allowed monitors</Label>
        <Input
          id="max-monitors"
          type="number"
          min={1}
          disabled={readOnly}
          value={String(value.maxMonitors)}
          onChange={(event) => {
            const parsed = Number.parseInt(event.target.value, 10);
            update('maxMonitors', Number.isNaN(parsed) ? 1 : parsed);
          }}
        />
        <p className="mt-1 text-xs text-slate-500">
          The exam requires a device check to enforce this limit.
        </p>
      </div>

      <div className="max-w-sm">
        <Label htmlFor="exit-behavior">Authorized exit behavior</Label>
        <Select
          id="exit-behavior"
          disabled={readOnly}
          value={value.authorizedExitBehavior}
          onChange={(event) =>
            update('authorizedExitBehavior', event.target.value as ExitBehavior)
          }
        >
          {EXIT_BEHAVIORS.map((behavior) => (
            <option key={behavior} value={behavior}>
              {EXIT_BEHAVIOR_LABELS[behavior]}
            </option>
          ))}
        </Select>
      </div>

      <p className="text-xs text-slate-400">
        Operating-system-level lockdown enforcement is provided by the secure
        desktop client (Phase 3); these settings define the required policy.
      </p>
    </div>
  );
}
