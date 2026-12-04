import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, Sparkles } from 'lucide-react';
import { useTomShell } from '@tom-os/app-kit';
import { todayIso, useTomStore } from '@tom-os/db';
import { KpiStrip, PageHeader, type KpiCellItem, type TabDefinition } from '@tom-os/ui';
import { BucketView } from './BucketView';
import { CircleView } from './CircleView';
import {
  countOverdueContacts,
  getLast7Days,
  MOOD_META,
  type LifeTabId,
} from './helpers';
import { MemoriesView } from './MemoriesView';
import { VitalityView } from './VitalityView';

const TAB_ROUTES: Record<LifeTabId, string> = {
  vitality: '/life',
  circle: '/life/circle',
  memories: '/life/memories',
  bucket: '/life/bucket',
};

const TAB_BREADCRUMB: Record<LifeTabId, string> = {
  vitality: 'Năng lượng & Thói quen',
  circle: 'Tom Circle (CRM)',
  memories: 'Nhật ký Hạnh phúc',
  bucket: 'Life Bucket List',
};

function resolveLifeTab(pathname: string): LifeTabId {
  if (pathname === '/life/circle' || pathname.endsWith('/circle')) {
    return 'circle';
  }
  if (pathname === '/life/memories' || pathname.endsWith('/memories')) {
    return 'memories';
  }
  if (pathname === '/life/bucket' || pathname.endsWith('/bucket')) {
    return 'bucket';
  }
  return 'vitality';
}

export const TomLifeApp: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data } = useTomStore();
  const { openAiSpotlight } = useTomShell();

  const activeTab = resolveLifeTab(location.pathname);
  const today = todayIso(0);

  // Shared modal triggers for PageHeader contextual CTA
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [bucketModalOpen, setBucketModalOpen] = useState(false);

  const overdueCount = useMemo(
    () => countOverdueContacts(data.contacts, today),
    [data.contacts, today]
  );

  const tabs = useMemo<TabDefinition[]>(
    () => [
      {
        id: 'vitality',
        label: 'Năng lượng & Thói quen',
        count: data.habits.length,
      },
      {
        id: 'circle',
        label: 'Tom Circle (CRM)',
        count: data.contacts.length,
      },
      {
        id: 'memories',
        label: 'Nhật ký Hạnh phúc',
        count: data.memories.length,
      },
      {
        id: 'bucket',
        label: 'Life Bucket List',
        count: data.bucketList.length,
      },
    ],
    [data.habits.length, data.contacts.length, data.memories.length, data.bucketList.length]
  );

  const kpiItems = useMemo<KpiCellItem[]>(() => {
    const todayCheckin = data.checkins.find((c) => c.date === today) ?? data.checkins[0];
    const energy = todayCheckin?.energyLevel ?? 4;
    const sleep = todayCheckin?.sleepHours ?? 7.5;
    const moodKey = todayCheckin?.mood ?? 'focused';
    const moodInfo = MOOD_META[moodKey];

    const days7 = getLast7Days();
    const days7Set = new Set(days7.map((d) => d.iso));
    const completedHabitHits = data.habits.reduce(
      (sum, h) => sum + h.completedDates.filter((d) => days7Set.has(d)).length,
      0
    );
    const totalHabitTarget = data.habits.reduce((sum, h) => sum + h.targetPerWeek, 0);
    const rhythmPct =
      totalHabitTarget > 0
        ? Math.min(100, Math.round((completedHabitHits / totalHabitTarget) * 100))
        : 0;

    const warmContacts = Math.max(0, data.contacts.length - overdueCount);
    const completedDreams = data.bucketList.filter((b) => b.completed).length;

    return [
      {
        label: 'Năng lượng & Giấc ngủ',
        value: `${energy}/5⚡ · ${sleep}h`,
        badge: <span className={`os-badge ${moodInfo.badgeTone}`}>{moodInfo.label}</span>,
        sub: todayCheckin?.completedMorning
          ? 'Đã định tâm buổi sáng hôm nay'
          : 'Sẵn sàng check-in năng lượng ngày mới',
      },
      {
        label: 'Nhịp Thói quen 7 ngày',
        value: `${completedHabitHits}/${totalHabitTarget} nhịp`,
        badge: (
          <span className={`os-badge ${rhythmPct >= 75 ? 'ok' : 'brand'}`}>{rhythmPct}%</span>
        ),
        sub: 'Nhịp sinh học bền vững, không áp lực đứt chuỗi',
      },
      {
        label: 'Kết nối Tom Circle',
        value: `${warmContacts}/${data.contacts.length} ấm áp`,
        badge:
          overdueCount > 0 ? (
            <span className="os-badge warn">{overdueCount} đến nhịp</span>
          ) : (
            <span className="os-badge ok">Trọn vẹn</span>
          ),
        sub:
          overdueCount > 0
            ? `${overdueCount} mối quan hệ đang chờ lời hỏi thăm`
            : 'Mọi vòng tròn quan hệ đều đang ấm áp',
      },
      {
        label: 'Hạnh phúc & Ước mơ',
        value: `${data.memories.length} kỷ niệm`,
        badge: (
          <span className="os-badge info">
            {completedDreams}/{data.bucketList.length} ước mơ
          </span>
        ),
        sub: 'Lưu giữ khoảnh khắc đẹp & trải nghiệm đáng sống',
      },
    ];
  }, [data.checkins, data.habits, data.contacts.length, data.memories.length, data.bucketList, overdueCount, today]);

  const handlePrimaryAction = () => {
    if (activeTab === 'circle') {
      setContactModalOpen(true);
    } else if (activeTab === 'memories') {
      setMemoryModalOpen(true);
    } else if (activeTab === 'bucket') {
      setBucketModalOpen(true);
    } else {
      setHabitModalOpen(true);
    }
  };

  const primaryActionLabel =
    activeTab === 'circle'
      ? '+ Thêm người quan trọng'
      : activeTab === 'memories'
        ? '+ Lưu khoảnh khắc đáng nhớ'
        : activeTab === 'bucket'
          ? '+ Thêm ước mơ / trải nghiệm'
          : '+ Thêm thói quen';

  return (
    <div className="os-container" style={{ width: '100%' }}>
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Tom Life & Circle', TAB_BREADCRUMB[activeTab]]}
        title="Tom Life & Circle"
        subtitle="Chăm sóc nền tảng năng lượng, giữ nhịp thói quen bền vững, trân trọng kỷ niệm hạnh phúc và kết nối sâu sắc với những người quan trọng nhất."
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(nextId) => {
          const route = TAB_ROUTES[nextId as LifeTabId] ?? '/life';
          navigate(route);
        }}
        actions={
          <>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() =>
                openAiSpotlight(
                  'Hãy nhìn vào mức năng lượng, nhịp thói quen 7 ngày và danh sách Tom Circle của tôi để gợi ý 2 hành động nhỏ giúp cân bằng cuộc sống và giữ ấm mối quan hệ tuần này.'
                )
              }
            >
              <Sparkles size={15} />
              Gợi ý cân bằng từ AI
            </button>
            <button type="button" className="btn btn-primary" onClick={handlePrimaryAction}>
              <Plus size={15} />
              {primaryActionLabel.replace(/^\+\s*/, '')}
            </button>
          </>
        }
      />

      <KpiStrip items={kpiItems} />

      {activeTab === 'vitality' && (
        <VitalityView
          habitModalOpen={habitModalOpen}
          onOpenHabitModal={() => setHabitModalOpen(true)}
          onCloseHabitModal={() => setHabitModalOpen(false)}
        />
      )}

      {activeTab === 'circle' && (
        <CircleView
          createModalOpen={contactModalOpen}
          onOpenCreateModal={() => setContactModalOpen(true)}
          onCloseCreateModal={() => setContactModalOpen(false)}
        />
      )}

      {activeTab === 'memories' && (
        <MemoriesView
          memoryModalOpen={memoryModalOpen}
          onOpenMemoryModal={() => setMemoryModalOpen(true)}
          onCloseMemoryModal={() => setMemoryModalOpen(false)}
        />
      )}

      {activeTab === 'bucket' && (
        <BucketView
          bucketModalOpen={bucketModalOpen}
          onOpenBucketModal={() => setBucketModalOpen(true)}
          onCloseBucketModal={() => setBucketModalOpen(false)}
        />
      )}
    </div>
  );
};
