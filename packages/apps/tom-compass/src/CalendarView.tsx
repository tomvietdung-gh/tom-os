import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flame,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  exportCalendarIcs,
  todayIso,
  useTomStore,
  type CalendarBlock,
} from '@tom-os/db';
import { EmptyState, KpiStrip, Modal, useTomUI } from '@tom-os/ui';
import {
  calcDurationMinutes,
  CALENDAR_CATEGORY_META,
  catPillStyle,
  formatDateVi,
  formatMinutesVi,
  shiftIsoDate,
} from './helpers';

export interface CalendarViewProps {
  openNewBlockModal: boolean;
  onOpenNewBlockModal: () => void;
  onCloseNewBlockModal: () => void;
}

const BLOCK_TEMPLATES: {
  label: string;
  title: string;
  startTime: string;
  endTime: string;
  category: CalendarBlock['category'];
  location: string;
  notes: string;
}[] = [
  {
    label: '⚡ 90p Deep Work Sáng',
    title: 'Deep Work: Kiến trúc & Xây dựng sản phẩm đòn bẩy cao',
    startTime: '08:30',
    endTime: '10:00',
    category: 'deep_work',
    location: 'Không gian tập trung · Tắt thông báo',
    notes: 'Tập trung tuyệt đối vào 1 đầu việc tạo giá trị tích lũy dài hạn.',
  },
  {
    label: '🤝 Họp đồng bộ 45p',
    title: 'Đồng bộ chiến lược & Chốt quyết định nhanh',
    startTime: '14:00',
    endTime: '14:45',
    category: 'meeting',
    location: 'Phòng họp / Google Meet',
    notes: 'Có sẵn agenda 3 điểm, kết thúc đúng giờ.',
  },
  {
    label: '💎 Review Tài sản 30p',
    title: 'Rà soát dòng tiền & Danh mục đầu tư tích sản',
    startTime: '17:00',
    endTime: '17:30',
    category: 'wealth',
    location: 'Tom’s OS · Tom Wealth',
    notes: 'Kiểm tra tỷ lệ phân bổ tài sản và dòng tiền ròng.',
  },
  {
    label: '🏃 Thể lực chiều',
    title: 'Chạy bộ 5km & Tái tạo năng lượng cơ thể',
    startTime: '18:00',
    endTime: '18:45',
    category: 'health',
    location: 'Công viên ngoài trời',
    notes: 'Giữ nhịp tim Zone 2, thư giãn đầu óc.',
  },
  {
    label: '🏡 Gia đình buổi tối',
    title: 'Ăn tối ấm cúng bên gia đình & Đọc sách',
    startTime: '19:45',
    endTime: '21:15',
    category: 'family',
    location: 'Tổ ấm',
    notes: 'Trọn vẹn hiện diện bên người thân, không nhìn màn hình công việc.',
  },
];

export const CalendarView: React.FC<CalendarViewProps> = ({
  openNewBlockModal,
  onOpenNewBlockModal,
  onCloseNewBlockModal,
}) => {
  const { data, addCalendarBlock, deleteCalendarBlock } = useTomStore();
  const { pushToast } = useTomUI();

  const today = todayIso(0);
  const yesterday = todayIso(-1);
  const tomorrow = todayIso(1);

  const [selectedDate, setSelectedDate] = useState<string>(today);

  // Modal Form State
  const [blockTitle, setBlockTitle] = useState('');
  const [blockDate, setBlockDate] = useState(today);
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:30');
  const [blockCategory, setBlockCategory] =
    useState<CalendarBlock['category']>('deep_work');
  const [blockLocation, setBlockLocation] = useState('');
  const [blockNotes, setBlockNotes] = useState('');

  // Keep modal date aligned with selectedDate whenever opened
  React.useEffect(() => {
    if (openNewBlockModal) {
      setBlockDate(selectedDate);
    }
  }, [openNewBlockModal, selectedDate]);

  const dayBlocks = useMemo(() => {
    return data.calendarBlocks
      .filter((b) => b.date === selectedDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [data.calendarBlocks, selectedDate]);

  const dayStats = useMemo(() => {
    const totalMins = dayBlocks.reduce(
      (sum, b) => sum + calcDurationMinutes(b.startTime, b.endTime),
      0
    );
    const deepWorkMins = dayBlocks
      .filter((b) => b.category === 'deep_work')
      .reduce((sum, b) => sum + calcDurationMinutes(b.startTime, b.endTime), 0);

    const byCategory = (
      Object.keys(CALENDAR_CATEGORY_META) as CalendarBlock['category'][]
    )
      .map((cat) => {
        const mins = dayBlocks
          .filter((b) => b.category === cat)
          .reduce(
            (sum, b) => sum + calcDurationMinutes(b.startTime, b.endTime),
            0
          );
        return { cat, mins };
      })
      .filter((item) => item.mins > 0);

    return {
      count: dayBlocks.length,
      totalMins,
      deepWorkMins,
      byCategory,
    };
  }, [dayBlocks]);

  const draftDuration = useMemo(
    () => calcDurationMinutes(blockStart, blockEnd),
    [blockStart, blockEnd]
  );

  const handleExportIcs = () => {
    if (data.calendarBlocks.length === 0) {
      pushToast({
        title: 'Chưa có khung giờ nào để xuất .ics',
        description: 'Hãy thêm ít nhất 1 khung giờ trước khi xuất tệp lịch.',
        tone: 'warn',
      });
      return;
    }
    exportCalendarIcs(data.calendarBlocks);
    pushToast({
      title: 'Đã xuất tệp lịch chuẩn .ics',
      description: `Đã đóng gói ${data.calendarBlocks.length} khung giờ để đồng bộ Google / Apple Calendar.`,
      tone: 'ok',
    });
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = blockTitle.trim();
    if (!trimmed) {
      pushToast({ title: 'Vui lòng nhập tên khung giờ', tone: 'warn' });
      return;
    }
    if (draftDuration <= 0) {
      pushToast({
        title: 'Giờ kết thúc phải sau giờ bắt đầu',
        description: 'Vui lòng kiểm tra lại khung thời gian HH:mm.',
        tone: 'warn',
      });
      return;
    }

    addCalendarBlock({
      title: trimmed,
      date: blockDate || selectedDate,
      startTime: blockStart,
      endTime: blockEnd,
      category: blockCategory,
      location: blockLocation.trim() || undefined,
      notes: blockNotes.trim() || undefined,
    });

    setSelectedDate(blockDate || selectedDate);
    setBlockTitle('');
    setBlockLocation('');
    setBlockNotes('');
    onCloseNewBlockModal();

    pushToast({
      title: 'Đã xếp khung giờ Time-blocking',
      description: `${blockStart} – ${blockEnd}: ${trimmed}`,
      tone: 'ok',
    });
  };

  const relativeDayLabel =
    selectedDate === today
      ? 'Hôm nay'
      : selectedDate === yesterday
      ? 'Hôm qua'
      : selectedDate === tomorrow
      ? 'Ngày mai'
      : 'Ngày đã chọn';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* KPI Strip */}
      <KpiStrip
        items={[
          {
            label: `Khung giờ (${relativeDayLabel})`,
            value: <span className="tabular">{dayStats.count}</span>,
            sub: formatDateVi(selectedDate, true),
            badge: <Calendar size={14} style={{ color: 'var(--primary)' }} />,
          },
          {
            label: 'Tổng thời gian đã khóa lịch',
            value: (
              <span className="tabular">
                {formatMinutesVi(dayStats.totalMins)}
              </span>
            ),
            sub: `${dayStats.totalMins} phút phân bổ chủ động`,
            badge: <Clock size={14} style={{ color: 'var(--info-fg)' }} />,
          },
          {
            label: 'Thời lượng Deep Work',
            value: (
              <span className="tabular">
                {formatMinutesVi(dayStats.deepWorkMins)}
              </span>
            ),
            sub:
              dayStats.totalMins > 0
                ? `Chiếm ${Math.round(
                    (dayStats.deepWorkMins / dayStats.totalMins) * 100
                  )}% lịch trong ngày`
                : 'Ưu tiên khóa khung sáng cho việc khó',
            badge: <Flame size={14} style={{ color: 'var(--ok-fg)' }} />,
          },
          {
            label: 'Tổng sự kiện sẵn sàng xuất .ics',
            value: (
              <span className="tabular">{data.calendarBlocks.length}</span>
            ),
            sub: 'Tương thích Apple / Google / Outlook Calendar',
            badge: <Download size={14} style={{ color: 'var(--muted)' }} />,
          },
        ]}
      />

      {/* Date Switcher + Export .ics + Add Block Toolbar */}
      <div
        className="os-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, border: '1px solid var(--border)' }}
            aria-label="Ngày trước đó"
            onClick={() => setSelectedDate((prev) => shiftIsoDate(prev, -1))}
          >
            <ChevronLeft size={15} />
          </button>

          <button
            type="button"
            className={`os-chip ${selectedDate === yesterday ? 'active' : ''}`}
            aria-pressed={selectedDate === yesterday}
            onClick={() => setSelectedDate(yesterday)}
          >
            Hôm qua
          </button>

          <button
            type="button"
            className={`os-chip ${selectedDate === today ? 'active' : ''}`}
            aria-pressed={selectedDate === today}
            onClick={() => setSelectedDate(today)}
          >
            Hôm nay
          </button>

          <button
            type="button"
            className={`os-chip ${selectedDate === tomorrow ? 'active' : ''}`}
            aria-pressed={selectedDate === tomorrow}
            onClick={() => setSelectedDate(tomorrow)}
          >
            Ngày mai
          </button>

          <button
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, border: '1px solid var(--border)' }}
            aria-label="Ngày kế tiếp"
            onClick={() => setSelectedDate((prev) => shiftIsoDate(prev, 1))}
          >
            <ChevronRight size={15} />
          </button>

          <input
            type="date"
            aria-label="Chọn ngày trên lịch"
            className="os-input tabular"
            style={{ width: 'auto', height: 32, padding: '0 10px', fontSize: 12.5 }}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <button type="button" className="btn" onClick={handleExportIcs}>
            <Download size={14} />
            Xuất lịch .ics
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenNewBlockModal}
          >
            <Plus size={15} />
            + Thêm khung giờ
          </button>
        </div>
      </div>

      {/* Category Time Allocation Strip (when day has blocks) */}
      {dayStats.byCategory.length > 0 && (
        <section
          className="os-card"
          style={{ padding: '14px 18px' }}
          aria-label="Cơ cấu phân bổ năng lượng trong ngày"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
              Phân bổ năng lượng ngày {formatDateVi(selectedDate, true)}
            </span>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--muted)' }}>
              Tổng {formatMinutesVi(dayStats.totalMins)}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              height: 9,
              borderRadius: 'var(--radius-pill)',
              overflow: 'hidden',
              gap: 2,
              background: 'var(--surface-2)',
              marginBottom: 10,
            }}
          >
            {dayStats.byCategory.map((seg) => (
              <div
                key={seg.cat}
                style={{
                  flex: seg.mins,
                  background: CALENDAR_CATEGORY_META[seg.cat].accentVar,
                }}
                title={`${CALENDAR_CATEGORY_META[seg.cat].label}: ${formatMinutesVi(
                  seg.mins
                )}`}
              />
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {dayStats.byCategory.map((seg) => {
              const meta = CALENDAR_CATEGORY_META[seg.cat];
              return (
                <span
                  key={seg.cat}
                  className="os-badge tabular"
                  style={catPillStyle(meta.catIndex)}
                >
                  {meta.label}: {formatMinutesVi(seg.mins)}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Chronological Timeline */}
      {dayBlocks.length === 0 ? (
        <EmptyState
          icon={<Calendar size={28} />}
          title={`Chưa có khung giờ nào trong ngày ${formatDateVi(selectedDate)}`}
          description="Thiết kế ngày làm việc chủ động bằng phương pháp Time-blocking: khóa cứng 90 phút Deep Work buổi sáng trước khi thế giới làm phiền bạn."
          action={
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="btn btn-primary"
                onClick={onOpenNewBlockModal}
              >
                <Plus size={15} />
                + Thêm khung giờ cho ngày này
              </button>
              {selectedDate !== today && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedDate(today)}
                >
                  Quay về Hôm nay
                </button>
              )}
            </div>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {dayBlocks.map((block) => {
            const catMeta = CALENDAR_CATEGORY_META[block.category];
            const durationMins = calcDurationMinutes(
              block.startTime,
              block.endTime
            );

            return (
              <article
                key={block.id}
                className="os-card"
                style={{
                  padding: '15px 18px',
                  display: 'flex',
                  alignItems: 'stretch',
                  gap: 16,
                  borderLeft: `4px solid ${catMeta.accentVar}`,
                }}
              >
                {/* Left Time Column */}
                <div
                  style={{
                    minWidth: 112,
                    flexShrink: 0,
                    paddingRight: 14,
                    borderRight: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <div
                    className="tabular"
                    style={{
                      fontFamily: 'var(--font-code)',
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text)',
                    }}
                  >
                    {block.startTime} – {block.endTime}
                  </div>
                  <span
                    className="os-badge tabular"
                    style={{ alignSelf: 'flex-start' }}
                  >
                    <Clock size={11} />
                    {formatMinutesVi(durationMins)}
                  </span>
                </div>

                {/* Right Content Column */}
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginBottom: 5,
                      }}
                    >
                      <span
                        className="os-badge"
                        style={catPillStyle(catMeta.catIndex)}
                      >
                        {catMeta.label}
                      </span>
                      {block.location && (
                        <span
                          style={{
                            fontSize: 12.5,
                            color: 'var(--muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <MapPin size={12} />
                          {block.location}
                        </span>
                      )}
                    </div>

                    <h3
                      style={{
                        margin: 0,
                        fontSize: 15.5,
                        fontWeight: 600,
                        color: 'var(--text)',
                        lineHeight: 1.4,
                      }}
                    >
                      {block.title}
                    </h3>

                    {block.notes && (
                      <p
                        style={{
                          margin: '6px 0 0',
                          fontSize: 13,
                          color: 'var(--text-2)',
                          lineHeight: 1.5,
                        }}
                      >
                        {block.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 32, height: 32, flexShrink: 0 }}
                    aria-label={`Xóa khung giờ ${block.title}`}
                    title="Xóa khung giờ"
                    onClick={() => {
                      deleteCalendarBlock(block.id);
                      pushToast({
                        title: 'Đã xóa khung giờ khỏi lịch',
                        description: `${block.startTime} – ${block.endTime}: ${block.title}`,
                      });
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* + Thêm khung giờ Modal */}
      <Modal
        open={openNewBlockModal}
        onClose={onCloseNewBlockModal}
        title="Thêm khung giờ Time-blocking"
        subtitle="Bảo vệ quỹ thời gian quý giá cho Deep Work, Tài sản, Sức khỏe và Gia đình."
        maxWidth={580}
        footer={
          <>
            <button type="button" className="btn" onClick={onCloseNewBlockModal}>
              Hủy
            </button>
            <button
              type="submit"
              form="add-calendar-block-form"
              className="btn btn-primary"
            >
              Lưu vào lịch
            </button>
          </>
        }
      >
        <form
          id="add-calendar-block-form"
          onSubmit={handleCreateBlock}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {/* Quick Preset Chips */}
          <div>
            <span className="os-field-label">
              <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Mẫu khung giờ nhanh (1 chạm)
            </span>
            <div className="os-chip-row">
              {BLOCK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className="os-chip"
                  onClick={() => {
                    setBlockTitle(tpl.title);
                    setBlockStart(tpl.startTime);
                    setBlockEnd(tpl.endTime);
                    setBlockCategory(tpl.category);
                    setBlockLocation(tpl.location);
                    setBlockNotes(tpl.notes);
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="cb-title">
              Tiêu đề khung giờ
            </label>
            <input
              id="cb-title"
              type="text"
              className="os-input"
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Ví dụ: Deep Work xây dựng tính năng cốt lõi..."
              required
            />
          </div>

          <div className="os-grid-3" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="cb-date">
                Ngày thực hiện
              </label>
              <input
                id="cb-date"
                type="date"
                className="os-input tabular"
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="cb-start">
                Giờ bắt đầu
              </label>
              <input
                id="cb-start"
                type="time"
                className="os-input tabular"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="os-field-label" htmlFor="cb-end">
                Giờ kết thúc
              </label>
              <input
                id="cb-end"
                type="time"
                className="os-input tabular"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                required
              />
            </div>
          </div>

          <div
            style={{
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              background:
                draftDuration > 0 ? 'var(--surface-2)' : 'var(--danger-bg)',
              color: draftDuration > 0 ? 'var(--text-2)' : 'var(--danger-fg)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Thời lượng tính toán tự động:</span>
            <strong className="tabular">
              {draftDuration > 0
                ? formatMinutesVi(draftDuration)
                : 'Giờ kết thúc cần lớn hơn giờ bắt đầu'}
            </strong>
          </div>

          <div className="os-grid-2" style={{ gap: 10 }}>
            <div>
              <label className="os-field-label" htmlFor="cb-category">
                Nhóm năng lượng
              </label>
              <select
                id="cb-category"
                className="os-select"
                value={blockCategory}
                onChange={(e) =>
                  setBlockCategory(e.target.value as CalendarBlock['category'])
                }
              >
                <option value="deep_work">Deep Work · Tập trung sâu</option>
                <option value="meeting">Họp & Đồng bộ</option>
                <option value="wealth">Tài chính & Đầu tư</option>
                <option value="health">Thể lực & Năng lượng</option>
                <option value="family">Gia đình & Tổ ấm</option>
              </select>
            </div>

            <div>
              <label className="os-field-label" htmlFor="cb-location">
                Địa điểm / Không gian
              </label>
              <input
                id="cb-location"
                type="text"
                className="os-input"
                value={blockLocation}
                onChange={(e) => setBlockLocation(e.target.value)}
                placeholder="Phòng làm việc, Peak View, Tổ ấm..."
              />
            </div>
          </div>

          <div>
            <label className="os-field-label" htmlFor="cb-notes">
              Ghi chú thực thi
            </label>
            <textarea
              id="cb-notes"
              className="os-textarea"
              rows={2}
              value={blockNotes}
              onChange={(e) => setBlockNotes(e.target.value)}
              placeholder="Mục tiêu cụ thể cần chốt xong trong khung giờ này..."
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
