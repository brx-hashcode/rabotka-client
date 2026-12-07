import { config } from "@/config";
import { RabotkaBaseController } from "./base-controller";
import type { UpdateAvatarResponse } from "./profile-controller";

/** One illustrated avatar: a hair style, a skin tone and a background. */
export type IllustratedAvatar = {
  hair: string;
  skin: number;
  background: number;
};

/** The choices the backend draws (GET public/avatars/illustrated/options). */
export type IllustratedAvatarOptions = {
  hairs: { key: string; label: string }[];
  skins: { index: number; color: string }[];
  backgrounds: { index: number; color: string }[];
};

/**
 * The drawing for a choice, from the backend (the only place avatars are
 * drawn): an <img> source, public and cached.
 */
export function illustratedAvatarPreviewUrl(avatar: IllustratedAvatar): string {
  const query = new URLSearchParams({
    hair: avatar.hair,
    skin: String(avatar.skin),
    background: String(avatar.background),
  });
  return `${config.apiUrl}/public/avatars/illustrated/preview?${query}`;
}

class AvatarController extends RabotkaBaseController {
  async getIllustratedOptions(): Promise<IllustratedAvatarOptions> {
    try {
      return await this.get<IllustratedAvatarOptions>(
        "/public/avatars/illustrated/options",
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /** Makes the illustrated avatar the profile photo; returns its URL. */
  async saveIllustrated(avatar: IllustratedAvatar): Promise<UpdateAvatarResponse> {
    try {
      return await this.post<UpdateAvatarResponse>(
        "/profile/avatar/illustrated",
        avatar,
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const {
  getIllustratedOptions: getIllustratedAvatarOptions,
  saveIllustrated: setIllustratedAvatar,
} = new AvatarController();
