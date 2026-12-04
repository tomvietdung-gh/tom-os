import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Pencil, Plus, Sparkles } from 'lucide-react';
import { exportCalendarIcs, todayIso, useTomStore } from '@tom-os/db';
import { PageHeader, useTomUI, type TabDefinition } from '@tom-os/ui';
import { useTomShell } from '@tom-os/app-kit';
import { CalendarView } from './CalendarView';
import { DecisionsView } from './DecisionsView';
import { GoalsView } from './GoalsView';
import { TasksView } from './TasksView';
import type { CompassTabId } from './helpers';

const TAB_ROUTES: Record<CompassTabId, string> = {
  goals: '/compass',
  tasks: '/compass/tasks',
  calendar: '/compass/calendar',
  decisions: '/compass/decisions',
};

const SECTION_COPY: Record<
  CompassTabId,
  { breadcrumb: string; title: string; subtitle: string; aiPrompt: string }
> = {
  goals: {
    breadcrumb: 'Mục tiêu & North Star',
    title: 'La bàn Chiến lược & OKRs',
    subtitle:
      'Kết nối tầm nhìn 3–5 năm với các Mục tiêu OKRs định lượng theo Quý để mọi nỗ lực đều tích lũy đúng hướng.',
    aiPrompt:
      'Hãy rà soát tiến độ các Mục tiêu OKRs hiện tại của tôi trong Tom Compass và đề xuất 2 hành động đòn bẩy cao nhất tuần này.',
  },
  tasks: {
    breadcrumb: 'Việc đòn bẩy',
    title: 'Bảng Thực thi Đòn Bẩy Cao',
    subtitle:
      'Ưu tiên việc tạo giá trị tích lũy dài hạn hơn sự bận rộn vụn vặt — tập trung dứt điểm các đầu việc ghim hôm nay.',
    aiPrompt:
      'Dựa trên danh sách Việc đòn bẩy đang mở của tôi, hãy giúp tôi sắp xếp thứ tự thực thi tối ưu cho hôm nay.',
  },
  calendar: {
    breadcrumb: 'Lịch Time-blocking',
    title: 'Lịch Time-blocking Chủ động',
    subtitle:
      'Khóa cứng khung giờ vàng cho Deep Work, Tài sản, Sức khỏe và Gia đình — xuất chuẩn .ics đồng bộ đa thiết bị.',
    aiPrompt:
      'Hãy xem lịch Time-blocking hôm nay của tôi và gợi ý cách bảo vệ khung giờ Deep Work hiệu quả hơn.',
  },
  decisions: {
    breadcrumb: 'Nhật ký Quyết định',
    title: 'Nhật ký Quyết định Chiến lược',
    subtitle:
      'Ghi lại bối cảnh, kỳ vọng và rủi ro tại thời điểm ra quyết định lớn để rèn luyện tư duy sắc bén qua năm tháng.',
    aiPrompt:
      'Hãy phân tích các Quyết định chiến lược đang theo dõi của tôi và đặt 3 câu hỏi phản tư sắc bén.',
  },
};

export function resolveCompassTab(pathname: string): CompassTabId {
  if (pathname.startsWith('/compass/tasks') || pathname.endsWith('/tasks')) {
    return 'tasks';
  }
  if (pathname.startsWith('/compass/calendar') || pathname.endsWith('/calendar')) {
    return 'calendar';
  }
  if (pathname.startsWith('/compass/decisions') || pathname.endsWith('/decisions')) {
    return 'decisions';
  }
  return 'goals';
}

export const CompassRoot: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data } = useTomStore();
  const { pushToast } = useTomUI();
  const { openAiSpotlight } = useTomShell();

  const activeTab = resolveCompassTab(location.pathname);
  const copy = SECTION_COPY[activeTab];
  const today = todayIso(0);

  // Shared modal states triggered from either PageHeader or sub-views
  const [openNewGoalModal, setOpenNewGoalModal] = useState(false);
  const [openNorthStarModal, setOpenNorthStarModal] = useState(false);
  const [openNewTaskModal, setOpenNewTaskModal] = useState(false);
  const [openNewBlockModal, setOpenNewBlockModal] = useState(false);
  const [openNewDecisionModal, setOpenNewDecisionModal] = useState(false);

  const tabs = useMemo<TabDefinition[]>(() => {
    const openHighLeverageCount = data.tasks.filter(
      (t) => t.leverageTier === 'high_leverage' && t.status !== 'done'
    ).length;
    const todayBlocksCount = data.calendarBlocks.filter(
      (b) => b.date === today
    ).length;

    return [
      {
        id: 'goals',
        label: 'Mục tiêu & North Star',
        count: data.goals.length,
      },
      {
        id: 'tasks',
        label: 'Việc đòn bẩy',
        count: openHighLeverageCount,
      },
      {
        id: 'calendar',
        label: 'Lịch Time-blocking',
        count: todayBlocksCount,
      },
      {
        id: 'decisions',
        label: 'Nhật ký Quyết định',
        count: data.decisions.length,
      },
    ];
  }, [data.calendarBlocks, data.decisions.length, data.goals.length, data.tasks, today]);

  const handleTabChange = (tabId: string) => {
    const targetRoute = TAB_ROUTES[tabId as CompassTabId] ?? '/compass';
    navigate(targetRoute);
  };

  const renderHeaderActions = () => {
    return (
      <>
        <button
          type="button"
          className="btn btn-soft"
          onClick={() => openAiSpotlight(copy.aiPrompt)}
        >
          <Sparkles size={14} />
          AI Quân sư
        </button>

        {activeTab === 'goals' && (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setOpenNorthStarModal(true)}
            >
              <Pencil size={14} />
              Kim chỉ nam
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setOpenNewGoalModal(true)}
            >
              <Plus size={15} />
              Thêm Mục tiêu
            </button>
          </>
        )}

        {activeTab === 'tasks' && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setOpenNewTaskModal(true)}
          >
            <Plus size={15} />
            Thêm việc chi tiết
          </button>
        )}

        {activeTab === 'calendar' && (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                exportCalendarIcs(data.calendarBlocks);
                pushToast({
                  title: 'Đã xuất tệp lịch chuẩn .ics',
                  description: `Đã tải xuống ${data.calendarBlocks.length} khung giờ Time-blocking.`,
                  tone: 'ok',
                });
              }}
            >
              <Download size={14} />
              Xuất lịch .ics
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setOpenNewBlockModal(true)}
            >
              <Plus size={15} />
              Thêm khung giờ
            </button>
          </>
        )}

        {activeTab === 'decisions' && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setOpenNewDecisionModal(true)}
          >
            <Plus size={15} />
            Ghi nhận Quyết định
          </button>
        )}
      </>
    );
  };

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={['Tom’s OS', 'Tom Compass', copy.breadcrumb]}
        title={copy.title}
        subtitle={copy.subtitle}
        actions={renderHeaderActions()}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {activeTab === 'goals' && (
        <GoalsView
          openNewGoalModal={openNewGoalModal}
          onOpenNewGoalModal={() => setOpenNewGoalModal(true)}
          onCloseNewGoalModal={() => setOpenNewGoalModal(false)}
          openNorthStarModal={openNorthStarModal}
          onOpenNorthStarModal={() => setOpenNorthStarModal(true)}
          onCloseNorthStarModal={() => setOpenNorthStarModal(false)}
        />
      )}

      {activeTab === 'tasks' && (
        <TasksView
          openNewTaskModal={openNewTaskModal}
          onOpenNewTaskModal={() => setOpenNewTaskModal(true)}
          onCloseNewTaskModal={() => setOpenNewTaskModal(false)}
        />
      )}

      {activeTab === 'calendar' && (
        <CalendarView
          openNewBlockModal={openNewBlockModal}
          onOpenNewBlockModal={() => setOpenNewBlockModal(true)}
          onCloseNewBlockModal={() => setOpenNewBlockModal(false)}
        />
      )}

      {activeTab === 'decisions' && (
        <DecisionsView
          openNewDecisionModal={openNewDecisionModal}
          onOpenNewDecisionModal={() => setOpenNewDecisionModal(true)}
          onCloseNewDecisionModal={() => setOpenNewDecisionModal(false)}
        />
      )}
    </div>
  );
};
