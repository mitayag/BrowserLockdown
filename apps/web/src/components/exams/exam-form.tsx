'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { CourseSelectOption, ExamPolicy } from '@/lib/types';
import { PolicyForm, defaultPolicyValue, type PolicyFormValue } from './policy-form';

export interface ExamFormValues {
  courseId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: string;
  canvasUrl: string;
  policy: PolicyFormValue;
}

export interface ExamSubmitPayload {
  courseId?: string;
  title: string;
  description?: string;
  startsAt?: string;
  endsAt?: string;
  durationMinutes?: number;
  canvasUrl: string;
  policy?: {
    presetId?: string;
    name?: string;
    restrictCopyPaste: boolean;
    restrictPrinting: boolean;
    restrictExternalNavigation: boolean;
    restrictApplicationSwitching: boolean;
    restrictScreenCapture: boolean;
    webcamRequired: boolean;
    monitoringEnabled: boolean;
    authorizedExitBehavior: PolicyFormValue['authorizedExitBehavior'];
    maxMonitors: number;
    blockExternalStorage: boolean;
    deviceCheckRequired: boolean;
  };
}

export interface ExamFormProps {
  courses: CourseSelectOption[];
  presets: ExamPolicy[];
  initial?: Partial<ExamFormValues>;
  lockCourse?: boolean;
  submitLabel: string;
  onSubmit: (payload: ExamSubmitPayload) => Promise<void>;
  onCancel?: () => void;
}

export function ExamForm({
  courses,
  presets,
  initial,
  lockCourse,
  submitLabel,
  onSubmit,
  onCancel,
}: ExamFormProps) {
  const [values, setValues] = useState<ExamFormValues>({
    courseId: initial?.courseId ?? '',
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    startsAt: initial?.startsAt ?? '',
    endsAt: initial?.endsAt ?? '',
    durationMinutes: initial?.durationMinutes ?? '',
    canvasUrl: initial?.canvasUrl ?? '',
    policy: initial?.policy ?? defaultPolicyValue(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof ExamFormValues>(
    key: K,
    value: ExamFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload: ExamSubmitPayload = {
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : undefined,
        endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : undefined,
        durationMinutes: values.durationMinutes
          ? Number(values.durationMinutes)
          : undefined,
        canvasUrl: values.canvasUrl.trim(),
        policy: {
          presetId: values.policy.presetId || undefined,
          name: values.policy.name || undefined,
          restrictCopyPaste: values.policy.restrictCopyPaste,
          restrictPrinting: values.policy.restrictPrinting,
          restrictExternalNavigation: values.policy.restrictExternalNavigation,
          restrictApplicationSwitching: values.policy.restrictApplicationSwitching,
          restrictScreenCapture: values.policy.restrictScreenCapture,
          webcamRequired: values.policy.webcamRequired,
          monitoringEnabled: values.policy.monitoringEnabled,
          authorizedExitBehavior: values.policy.authorizedExitBehavior,
          maxMonitors: values.policy.maxMonitors,
          blockExternalStorage: values.policy.blockExternalStorage,
          deviceCheckRequired: values.policy.deviceCheckRequired,
        },
      };
      if (!lockCourse) {
        payload.courseId = values.courseId;
      }
      await onSubmit(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save exam.');
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {error ? <FieldError message={error} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {!lockCourse ? (
          <div>
            <Label htmlFor="exam-course">Course</Label>
            <Select
              id="exam-course"
              required
              value={values.courseId}
              onChange={(event) => update('courseId', event.target.value)}
            >
              <option value="">Select a course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.title}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <div className={lockCourse ? 'sm:col-span-2' : undefined}>
          <Label htmlFor="exam-title">Exam title</Label>
          <Input
            id="exam-title"
            required
            minLength={2}
            value={values.title}
            onChange={(event) => update('title', event.target.value)}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="exam-description">Description (optional)</Label>
        <Input
          id="exam-description"
          value={values.description}
          onChange={(event) => update('description', event.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="exam-starts">Starts at (optional)</Label>
          <Input
            id="exam-starts"
            type="datetime-local"
            value={values.startsAt}
            onChange={(event) => update('startsAt', event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="exam-ends">Ends at (optional)</Label>
          <Input
            id="exam-ends"
            type="datetime-local"
            value={values.endsAt}
            onChange={(event) => update('endsAt', event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="exam-duration">Duration (minutes, optional)</Label>
          <Input
            id="exam-duration"
            type="number"
            min={1}
            value={values.durationMinutes}
            onChange={(event) => update('durationMinutes', event.target.value)}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="exam-canvas-url">Canvas quiz URL (optional)</Label>
        <Input
          id="exam-canvas-url"
          type="url"
          placeholder="https://hau.instructure.com/courses/…/assignments/…"
          value={values.canvasUrl}
          onChange={(event) => update('canvasUrl', event.target.value)}
        />
        <p className="mt-1 text-xs text-slate-500">
          If set, Safe Exam Browser opens this Canvas quiz directly. Leave empty
          to use the built-in exam screen.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 p-4">
        <h3 className="mb-4 text-sm font-semibold text-slate-900">
          Security policy
        </h3>
        <PolicyForm
          presets={presets}
          value={values.policy}
          onChange={(policy) => update('policy', policy)}
        />
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="submit"
          disabled={
            submitting || values.title.trim().length < 2 || (!lockCourse && !values.courseId)
          }
        >
          {submitting ? 'Saving…' : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
