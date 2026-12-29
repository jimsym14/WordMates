'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme-provider';
import { FirebaseProvider } from '@/components/firebase-provider';
import { ColorStyleProvider } from '@/components/color-style-provider';
import { FriendsModalProvider } from '@/components/friends-modal-provider';
import { RealtimeProvider } from '@/components/realtime-provider';
import { NotificationsProvider } from '@/components/notifications-provider';
import { SoundProvider } from '@/components/sound-provider';
import { FxProvider } from '@/components/fx/fx-provider';
import { SeasonalAmbient } from '@/components/fx/seasonal-ambient';
import { DesertBackdrop } from '@/components/fx/desert-backdrop';
import { RewardsProvider } from '@/components/rewards-provider';
import { InteractionGuard } from '@/components/interaction-guard';
import { DockProvider } from '@/components/dock/corner-dock';
import { PlayLauncherProvider } from '@/components/play/play-launcher';
import { ProfileCardProvider } from '@/components/profile/profile-card';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <FirebaseProvider>
        <ColorStyleProvider>
          <RealtimeProvider>
            <NotificationsProvider>
              <SoundProvider>
                <FxProvider>
                  <RewardsProvider>
                    <InteractionGuard />
                    <DesertBackdrop />
                    <SeasonalAmbient />
                    <PlayLauncherProvider>
                      <FriendsModalProvider>
                        <DockProvider>
                          <ProfileCardProvider>{children}</ProfileCardProvider>
                        </DockProvider>
                      </FriendsModalProvider>
                    </PlayLauncherProvider>
                  </RewardsProvider>
                </FxProvider>
              </SoundProvider>
            </NotificationsProvider>
          </RealtimeProvider>
        </ColorStyleProvider>
      </FirebaseProvider>
    </ThemeProvider>
  );
}
