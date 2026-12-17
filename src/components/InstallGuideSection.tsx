import React from 'react';
import { Download, FolderOpen, Globe, MousePointerClick } from 'lucide-react';

export const InstallGuideSection: React.FC = () => {
  return (
    <section
      id="install"
      className="border-t border-[#E4E4E0] dark:border-[#2B2B33] bg-white dark:bg-[#18181C]"
    >
      <div className="max-w-[1160px] mx-auto px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] mb-2">
              Ready to Install
            </p>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] text-balance">
              Load Daily Reading Counter in under thirty seconds
            </h2>
            <p className="text-[15px] text-[#52525B] dark:text-[#A1A1AA] mt-2 leading-relaxed">
              The complete unpacked extension lives in the project&apos;s{' '}
              <code className="font-mono-tabular text-[13px] px-1.5 py-0.5 rounded bg-[#EFEFE9] dark:bg-[#232329] text-[#18181B] dark:text-[#F4F4F5]">
                extension/
              </code>{' '}
              directory, or you can download the ready-to-unzip archive directly.
            </p>
          </div>

          <a
            href="/daily-reading-counter.zip"
            download="daily-reading-counter.zip"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download Extension (.zip)</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-xl bg-[#F7F7F5] dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#2B2B33]">
            <p className="text-xs font-semibold text-[#71717A] dark:text-[#8B8B96] font-mono-tabular mb-2">
              01
            </p>
            <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-2">
              Open Extensions Page
            </h3>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
              Navigate to{' '}
              <code className="font-mono-tabular text-xs px-1.5 py-0.5 rounded bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33]">
                chrome://extensions
              </code>{' '}
              in Chrome, Brave, Arc, or Edge and toggle <strong>Developer mode</strong> on in the
              top-right corner.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#F7F7F5] dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#2B2B33]">
            <p className="text-xs font-semibold text-[#71717A] dark:text-[#8B8B96] font-mono-tabular mb-2">
              02
            </p>
            <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-2">
              Load Unpacked Folder
            </h3>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
              Click <strong>Load unpacked</strong> and select the{' '}
              <code className="font-mono-tabular text-xs px-1.5 py-0.5 rounded bg-white dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#2B2B33]">
                extension/
              </code>{' '}
              folder (or the unzipped download). No npm build step or API key required.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#F7F7F5] dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#2B2B33]">
            <p className="text-xs font-semibold text-[#71717A] dark:text-[#8B8B96] font-mono-tabular mb-2">
              03
            </p>
            <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-2">
              Configure Day &amp; Page Rules
            </h3>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
              Pin Daily Reading Counter to your toolbar and open Settings to set your custom day
              start hour (e.g., 4:00 AM) and characters-per-page threshold.
            </p>
          </div>
        </div>

        {/* Core Workflows */}
        <div
          id="workflows"
          className="mt-14 pt-12 border-t border-[#E4E4E0] dark:border-[#2B2B33]"
        >
          <h3 className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] mb-6">
            Built for fast, distraction-free daily reading tracking
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <MousePointerClick className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  Right-Click Context Menu
                </h4>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
                  Highlight any passage, right-click, and choose <strong>Log Read Text</strong>. An
                  unobtrusive toast confirms characters and words on-page.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  One-Click Popup Button
                </h4>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
                  If text is highlighted when you click the toolbar icon, a prominent{' '}
                  <strong>Log</strong> button appears right at the top of the popup.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  Multilingual Word Engine
                </h4>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed m-0">
                  Uses native browser word segmentation to count words accurately in English,
                  European scripts, Japanese, Chinese, and Korean.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
