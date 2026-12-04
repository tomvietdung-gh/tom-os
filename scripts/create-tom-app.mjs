#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const rawName = process.argv[2];
if (!rawName) {
  console.error('Usage: npm run create-tom-app <app-slug> [Display Name]');
  process.exit(1);
}

const slug = rawName
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, '-')
  .replace(/^-+|-+$/g, '');

const displayName =
  process.argv.slice(3).join(' ').trim() ||
  slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const targetDir = path.join(rootDir, 'packages', 'apps', slug);
if (fs.existsSync(targetDir)) {
  console.error(`Error: App directory already exists at ${targetDir}`);
  process.exit(1);
}

fs.mkdirSync(path.join(targetDir, 'src'), { recursive: true });

fs.writeFileSync(
  path.join(targetDir, 'package.json'),
  JSON.stringify(
    {
      name: `@tom-os/app-${slug}`,
      version: '1.0.0',
      private: true,
      type: 'module',
      main: './src/manifest.tsx',
      types: './src/manifest.tsx',
    },
    null,
    2
  ) + '\n'
);

const manifestSource = `import React, { useState } from 'react';
import { Sparkles, Layers } from 'lucide-react';
import { defineTomApp } from '@tom-os/app-kit';
import { PageHeader, KpiStrip, useTomUI } from '@tom-os/ui';

const AppRoot: React.FC = () => {
  const { pushToast } = useTomUI();
  const [count, setCount] = useState(0);

  return (
    <div className="os-container">
      <PageHeader
        breadcrumbs={["Tom's OS", 'Custom Native App']}
        title="${displayName}"
        subtitle="Ứng dụng Native khởi tạo tự động bằng @tom-os/app-kit — đồng bộ 100% 4 chủ đề cảm xúc & Guest Sandbox."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCount((c) => c + 1);
              pushToast({ title: 'Tương tác thành công!', description: '${displayName} đang chạy Native 0ms.' });
            }}
          >
            <Sparkles size={15} /> Thao tác thử ({count})
          </button>
        }
      />

      <KpiStrip
        items={[
          { label: 'Chế độ tích hợp', value: 'Mức 3 · Native', sub: 'Zero-reload trong AppShell' },
          { label: 'Tốc độ phản hồi', value: '0ms', sub: 'Local-First Store' },
          { label: 'Chia sẻ Khách mời', value: '/s/${slug}', sub: 'Cô lập bảo mật tuyệt đối' },
          { label: 'Số lần tương tác', value: count, sub: 'State nội bộ' },
        ]}
      />

      <section className="os-card">
        <h2 className="os-card-title">Bắt đầu phát triển ${displayName}</h2>
        <p style={{ marginTop: 8, color: 'var(--muted)' }}>
          Chỉnh sửa trực tiếp tại <code>packages/apps/${slug}/src/manifest.tsx</code>. Hệ thống tự động nhận diện route <code>/apps/run/${slug}</code> và Guest Link <code>/s/${slug}</code>!
        </p>
      </section>
    </div>
  );
};

export default defineTomApp({
  id: 'app-${slug}',
  slug: '${slug}',
  name: '${displayName}',
  tagline: 'Ứng dụng Native trên nền tảng Tom’s OS',
  shortDesc: 'Được tạo tự động bằng CLI create-tom-app.',
  category: 'Công việc & AI',
  visibility: 'public',
  sidebar: () => [
    {
      title: '${displayName}',
      items: [{ to: '/apps/run/${slug}', label: 'Tổng quan', icon: Layers, end: true }],
    },
  ],
  RootComponent: AppRoot,
});
`;

fs.writeFileSync(path.join(targetDir, 'src', 'manifest.tsx'), manifestSource);

console.log(`✅ Đã khởi tạo Native App "${displayName}" thành công tại packages/apps/${slug}!`);
console.log(`   • Mở trong Tom's OS: /apps/run/${slug}`);
console.log(`   • Link chia sẻ khách mời: /s/${slug}`);
