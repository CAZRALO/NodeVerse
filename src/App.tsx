import React, { useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Canvas2D } from './components/canvas2d/Canvas2D';
import { Canvas3D } from './components/canvas3d/Canvas3D';
import { DesktopSidebar } from './components/layout/DesktopSidebar';
import { MobileBottomBar } from './components/layout/MobileBottomBar';
import { TabletFloatingBar } from './components/layout/TabletFloatingBar';
import { TopBar } from './components/layout/TopBar';
import { ExportImportModal } from './components/ui/ExportImportModal';
import { InspectorPanel } from './components/ui/InspectorPanel';
import { ShortcutsModal } from './components/ui/ShortcutsModal';
import { SyncModal } from './components/ui/SyncModal';
import { useGraphStore } from './store/useGraphStore';
import { useSyncStore } from './store/useSyncStore';

export function App(): React.ReactElement {
  const initialized = useGraphStore((s) => s.initialized);
  const viewMode = useGraphStore((s) => s.viewMode);
  const statusAnnouncement = useGraphStore((s) => s.statusAnnouncement);
  const initFromDb = useGraphStore((s) => s.initFromDb);
  const initSync = useSyncStore((s) => s.initSync);

  const [exportOpen, setExportOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    void initFromDb().then(() => initSync());
  }, [initFromDb, initSync]);

  return (
    <ReactFlowProvider>
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#0B1120] text-[#F8FAFC]">
        <TopBar
          onOpenExport={() => setExportOpen(true)}
          onOpenSync={() => setSyncOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
        />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <DesktopSidebar
            onOpenExport={() => setExportOpen(true)}
            onOpenSync={() => setSyncOpen(true)}
          />

          <main className="relative min-w-0 flex-1 overflow-hidden">
            {!initialized ? (
              <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">
                Đang nạp dữ liệu từ IndexedDB...
              </div>
            ) : viewMode === '2d' ? (
              <Canvas2D />
            ) : (
              <Canvas3D />
            )}

            <TabletFloatingBar />
          </main>

          <InspectorPanel />
        </div>

        <MobileBottomBar />

        {/* Live status region for assistive technology (outside toolbars) */}
        <p role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </p>

        <ExportImportModal open={exportOpen} onClose={() => setExportOpen(false)} />
        <SyncModal open={syncOpen} onClose={() => setSyncOpen(false)} />
        <ShortcutsModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      </div>
    </ReactFlowProvider>
  );
}

export default App;
