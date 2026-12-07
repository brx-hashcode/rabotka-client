import { RabotkaBaseController } from "./base-controller";

/** The worker's public LinkedIn profile, sent with every application. */
export type ProfileLinkedin = {
  /** https://www.linkedin.com/in/<slug>, as the server normalised it. */
  url: string | null;
};

class ProfileLinkedinController extends RabotkaBaseController {
  async getProfileLinkedin(): Promise<ProfileLinkedin> {
    try {
      return await this.get<ProfileLinkedin>("/profile/me/linkedin");
    } catch (error) {
      this.handleError(error);
    }
  }

  async setProfileLinkedin(url: string): Promise<ProfileLinkedin> {
    try {
      return await this.put<ProfileLinkedin>("/profile/me/linkedin", { url });
    } catch (error) {
      this.handleError(error);
    }
  }

  async removeProfileLinkedin(): Promise<ProfileLinkedin> {
    try {
      return await this.delete<ProfileLinkedin>("/profile/me/linkedin");
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const { getProfileLinkedin, setProfileLinkedin, removeProfileLinkedin } =
  new ProfileLinkedinController();
