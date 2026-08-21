import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PoliciesService } from './policies.service';

const actor = {
  id: 'actor-1',
  email: 'admin@hau.edu',
  fullName: 'Admin',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

describe('PoliciesService', () => {
  let prisma: {
    examPolicy: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let audit: { record: jest.Mock };
  let service: PoliciesService;

  beforeEach(() => {
    prisma = {
      examPolicy: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new PoliciesService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
    );
  });

  it('creates a preset and only maps provided fields', async () => {
    prisma.examPolicy.create.mockResolvedValue({
      id: 'p1',
      name: 'Strict',
      description: null,
      isPreset: true,
      restrictCopyPaste: true,
      restrictPrinting: false,
      restrictExternalNavigation: false,
      restrictApplicationSwitching: false,
      restrictScreenCapture: false,
      webcamRequired: false,
      monitoringEnabled: false,
      authorizedExitBehavior: 'SUBMIT',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.create(
      { name: 'Strict', restrictCopyPaste: true },
      actor,
      meta,
    );

    const data = prisma.examPolicy.create.mock.calls[0][0].data;
    expect(data.isPreset).toBe(true);
    expect(data.name).toBe('Strict');
    expect(data.restrictCopyPaste).toBe(true);
    // Unspecified fields are omitted so DB defaults apply.
    expect(data.restrictPrinting).toBeUndefined();
  });

  it('rejects access to a non-existent preset', async () => {
    prisma.examPolicy.findFirst.mockResolvedValue(null);
    await expect(service.getPreset('missing')).rejects.toThrow(
      'Policy preset not found',
    );
  });
});
