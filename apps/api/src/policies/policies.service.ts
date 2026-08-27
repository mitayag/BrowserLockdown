import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CurrentUser, ExamPolicy, Paginated } from '@sep/types';
import { toPolicy } from '../common/mappers';
import type { ClientMeta } from '../common/http.utils';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { PolicyFieldsDto } from './dto/policy-fields.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';

export interface ListPoliciesQuery {
  page: number;
  pageSize: number;
  search: string;
}

type PolicyFieldData = Pick<
  Prisma.ExamPolicyCreateInput,
  | 'restrictCopyPaste'
  | 'restrictPrinting'
  | 'restrictExternalNavigation'
  | 'restrictApplicationSwitching'
  | 'restrictScreenCapture'
  | 'webcamRequired'
  | 'monitoringEnabled'
  | 'authorizedExitBehavior'
  | 'maxMonitors'
  | 'blockExternalStorage'
  | 'deviceCheckRequired'
>;

@Injectable()
export class PoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listPresets(query: ListPoliciesQuery): Promise<Paginated<ExamPolicy>> {
    const where: Prisma.ExamPolicyWhereInput = { isPreset: true };
    if (query.search) {
      where.name = { contains: query.search };
    }
    const skip = (query.page - 1) * query.pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.examPolicy.count({ where }),
      this.prisma.examPolicy.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: query.pageSize,
      }),
    ]);
    return {
      items: rows.map(toPolicy),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getPreset(id: string): Promise<ExamPolicy> {
    const row = await this.prisma.examPolicy.findFirst({
      where: { id, isPreset: true },
    });
    if (!row) {
      throw new NotFoundException('Policy preset not found');
    }
    return toPolicy(row);
  }

  async create(
    dto: CreatePolicyDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<ExamPolicy> {
    const row = await this.prisma.examPolicy.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isPreset: true,
        ...this.fieldData(dto),
      },
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'POLICY',
      action: 'policy.create',
      targetType: 'policy',
      targetId: row.id,
      metadata: { summary: `Created policy preset "${row.name}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toPolicy(row);
  }

  async update(
    id: string,
    dto: UpdatePolicyDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<ExamPolicy> {
    const existing = await this.prisma.examPolicy.findFirst({
      where: { id, isPreset: true },
    });
    if (!existing) {
      throw new NotFoundException('Policy preset not found');
    }

    const data: Prisma.ExamPolicyUpdateInput = {};
    if (dto.name !== undefined && dto.name.trim() !== existing.name) {
      data.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }
    Object.assign(data, this.fieldData(dto));

    const row = await this.prisma.examPolicy.update({ where: { id }, data });

    await this.audit.record({
      actorId: actor.id,
      category: 'POLICY',
      action: 'policy.update',
      targetType: 'policy',
      targetId: id,
      metadata: { summary: `Updated policy preset "${row.name}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toPolicy(row);
  }

  async remove(id: string, actor: CurrentUser, meta: ClientMeta): Promise<void> {
    const existing = await this.prisma.examPolicy.findFirst({
      where: { id, isPreset: true },
    });
    if (!existing) {
      throw new NotFoundException('Policy preset not found');
    }
    // Presets are copied into exams (never referenced), so deletion is safe.
    await this.prisma.examPolicy.delete({ where: { id } });
    await this.audit.record({
      actorId: actor.id,
      category: 'POLICY',
      action: 'policy.delete',
      targetType: 'policy',
      targetId: id,
      metadata: { summary: `Deleted policy preset "${existing.name}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  /** Extract only the policy-field values provided in a DTO. */
  private fieldData(dto: PolicyFieldsDto): PolicyFieldData {
    const data: PolicyFieldData = {};
    if (dto.restrictCopyPaste !== undefined) {
      data.restrictCopyPaste = dto.restrictCopyPaste;
    }
    if (dto.restrictPrinting !== undefined) {
      data.restrictPrinting = dto.restrictPrinting;
    }
    if (dto.restrictExternalNavigation !== undefined) {
      data.restrictExternalNavigation = dto.restrictExternalNavigation;
    }
    if (dto.restrictApplicationSwitching !== undefined) {
      data.restrictApplicationSwitching = dto.restrictApplicationSwitching;
    }
    if (dto.restrictScreenCapture !== undefined) {
      data.restrictScreenCapture = dto.restrictScreenCapture;
    }
    if (dto.webcamRequired !== undefined) {
      data.webcamRequired = dto.webcamRequired;
    }
    if (dto.monitoringEnabled !== undefined) {
      data.monitoringEnabled = dto.monitoringEnabled;
    }
    if (dto.authorizedExitBehavior !== undefined) {
      data.authorizedExitBehavior = dto.authorizedExitBehavior;
    }
    if (dto.maxMonitors !== undefined) {
      data.maxMonitors = dto.maxMonitors;
    }
    if (dto.blockExternalStorage !== undefined) {
      data.blockExternalStorage = dto.blockExternalStorage;
    }
    if (dto.deviceCheckRequired !== undefined) {
      data.deviceCheckRequired = dto.deviceCheckRequired;
    }
    return data;
  }
}
