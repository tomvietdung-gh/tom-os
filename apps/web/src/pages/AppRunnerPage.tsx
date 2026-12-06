import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Layers, Share2 } from 'lucide-react';
import { useTomStore } from '@tom-os/db';
import { BridgeAppViewport } from '@tom-os/bridge';
import { EmptyState, PageHeader, useTomUI } from '@tom-os/ui';
import { findNativeManifestBySlug } from '../registry/appRegistry';

export const AppRunnerPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data } = useTomStore();
  const { theme, privacyMasked, pushToast } = useTomUI();

  const nativeManifest = findNativeManifestBySlug(slug);
  const customApp = data.customApps.find((a) => a.slug === slug);

  if (nativeManifest) {
    const RootComp = nativeManifest.RootComponent;
    return <RootComp />;
  }

  if (customApp) {
    const shareUrl = `${window.location.origin}/s/${customApp.slug}`;
    return (
      <div className="os-container wide">
        <PageHeader
          breadcrumbs={['Tom App Studio', customApp.category]}
          title={customApp.name}
          subtitle={customApp.shortDesc}
          actions={
            <>
              <button type="button" className="btn btn-sm" onClick={() => navigate('/apps')}>
                <ArrowLeft size={13.5} /> Kho ứng dụng
              </button>
              {customApp.visibility !== 'private' && (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(shareUrl);
                    pushToast({
                      title: 'Đã sao chép Guest Link cô lập!',
                      description: shareUrl,
                    });
                  }}
                >
                  <Share2 size={13.5} /> Chia sẻ /s/{customApp.slug}
                </button>
              )}
              <a
                href={customApp.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
              >
                Mở tab gốc <ExternalLink size={13} />
              </a>
            </>
          }
        />

        <BridgeAppViewport
          app={customApp}
          theme={theme}
          privacyMasked={privacyMasked}
          onToast={(title, description) => pushToast({ title, description })}
        />
      </div>
    );
  }

  return (
    <div className="os-container">
      <EmptyState
        icon={<Layers size={28} />}
        title={`Không tìm thấy ứng dụng "${slug}"`}
        description="Ứng dụng này có thể đã bị gỡ hoặc chưa được đăng ký trong Tom App Studio."
        action={
          <button type="button" className="btn btn-primary" onClick={() => navigate('/apps')}>
            Quay về Tom App Studio
          </button>
        }
      />
    </div>
  );
};
