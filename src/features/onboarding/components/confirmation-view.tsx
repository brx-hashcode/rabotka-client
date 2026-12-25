import { useCallback, useState } from "react";
import { useOnboardingStore } from "@/stores/onboardingStore";
import { useOnboardingMutation } from "@/hooks/use-onboarding-mutation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "react-router";
import {
  Loader2,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Briefcase,
  ClipboardList,
  CreditCard,
  Globe,
  Building2,
  IdCard,
} from "lucide-react";
import { InfoCard } from "./info-card";
import { ReferralCodeField } from "./referral-code-field";
import { confirmationContent } from "@/content/onboarding";
import {
  documentTypeLabel as documentTypeLabelFor,
  requiresBackSide,
} from "@/lib/kyc-document-types";
import { kycUploadState } from "@/lib/kyc-upload-state";
import { cn } from "@/lib/utils";

type OnboardingStep =
  | "personal-informations"
  | "profile-type"
  | "kyc-documents"
  | "confirmation";

type ConfirmationViewProps = {
  currentStep: OnboardingStep;
  onBack: () => void;
  /** `documentsLater`: signed up with « Plus tard », no document sent. */
  onSuccess: (
    email: string,
    creditedBalance: number,
    documentsLater: boolean,
  ) => void;
  onError: () => void;
};

export function ConfirmationView({
  currentStep,
  onBack,
  onSuccess,
  onError,
}: Readonly<ConfirmationViewProps>) {
  const { personalInfo, kycData, isSubmitting } = useOnboardingStore();

  const mutation = useOnboardingMutation();
  const [policyAccepted, setPolicyAccepted] = useState(false);

  // Read before the mutation: it resets the store on success.
  const documentsLater = kycUploadState(kycData) === "none";

  const handleSubmit = useCallback(async () => {
    try {
      const result = await mutation.mutateAsync();
      onSuccess(personalInfo.email, result.creditedBalance, documentsLater);
    } catch (error) {
      console.error(error);
      onError();
    }
  }, [mutation, onSuccess, onError, personalInfo.email, documentsLater]);

  const content = confirmationContent;

  const documentTypeLabel = documentTypeLabelFor(kycData.documentType) ?? "-";

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-100 rounded-lg">
            <ClipboardList className="h-5 w-5 text-green-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900">
            {content.pageTitle}
          </h3>
        </div>
      </div>
      <div className="space-y-6">
        <section>
          <div className="grid grid-cols-1 gap-4">
            <InfoCard
              label={content.personalInfo.fields.firstName}
              icon={User}
              value={personalInfo.firstName}
            />
            <InfoCard
              label={content.personalInfo.fields.lastName}
              icon={User}
              value={personalInfo.lastName}
            />
            {/* Only when one was given. The field is optional and most people
                leave it blank, so an empty card here would read as a step they
                forgot rather than a choice the form offered them. */}
            {personalInfo.email && (
              <InfoCard
                label={content.personalInfo.fields.email}
                icon={Mail}
                value={personalInfo.email}
              />
            )}
            <InfoCard
              label={content.personalInfo.fields.phone}
              icon={Phone}
              value={personalInfo.phone}
            />
            <InfoCard
              label={content.personalInfo.fields.country}
              icon={Globe}
              value={personalInfo.countryName}
            />
            <InfoCard
              label={content.personalInfo.fields.city}
              icon={Building2}
              value={personalInfo.city}
            />
            <InfoCard
              label={content.personalInfo.fields.address}
              icon={MapPin}
              value={personalInfo.address}
              colSpan={2}
            />
            <InfoCard
              label={content.personalInfo.fields.description}
              icon={FileText}
              value={
                personalInfo.description ||
                content.personalInfo.defaultDescription
              }
              colSpan={2}
            />
            {kycData.categoryNames.length > 0 && (
              <InfoCard
                label={content.personalInfo.fields.category}
                icon={Briefcase}
                value={kycData.categoryNames.join(", ")}
                colSpan={2}
              />
            )}
            <InfoCard
              label={content.personalInfo.fields.profileType}
              icon={Briefcase}
              value=""
              variant={kycData.profileType === "WORKER" ? "green" : "red"}
            >
              <Badge
                variant="default"
                className={cn(
                  "text-white font-semibold px-3 py-1",
                  kycData.profileType === "WORKER"
                    ? "bg-green-500 hover:bg-green-600"
                    : "bg-red-500 hover:bg-red-600",
                )}
              >
                {kycData.profileType === "WORKER"
                  ? content.profileTypes.worker
                  : content.profileTypes.employer}
              </Badge>
            </InfoCard>
            {!documentsLater && (
            <InfoCard
              label={content.personalInfo.fields.documentType}
              icon={CreditCard}
              value=""
            >
              <Badge
                variant="secondary"
                className="text-gray-700 font-semibold px-3 py-1 border-transparent"
              >
                {documentTypeLabel}
              </Badge>
            </InfoCard>
            )}
          </div>
        </section>

        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            {content.kycDocuments.title}
          </h3>
          {/* « Plus tard »: nothing to show but when and where they are sent. */}
          {documentsLater ? (
            <div className="flex items-start gap-3 rounded-lg bg-amber-50 p-4 shadow-soft">
              <div className="rounded-lg bg-white p-2">
                <IdCard className="size-5 text-amber-600" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-amber-900">
                  {content.kycDocuments.laterTitle}
                </p>
                <p className="text-sm text-amber-800">
                  {content.kycDocuments.later}
                </p>
                {/* Back to the documents step: changing one's mind costs a tap. */}
                <button
                  type="button"
                  onClick={onBack}
                  disabled={isSubmitting}
                  className="pt-1 text-sm font-medium text-amber-900 underline underline-offset-4 disabled:opacity-50"
                >
                  {content.kycDocuments.laterAction}
                </button>
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-1 gap-4">
            <div className="bg-card shadow-soft rounded-lg p-4">
              <p className="text-sm font-medium text-gray-700 mb-2">
                {content.kycDocuments.documentIdentity}
              </p>
              {kycData.kycDocumentPreview ? (
                <div className="space-y-2">
                  <img
                    src={kycData.kycDocumentPreview}
                    alt="Pièce d'identité"
                    className="w-full h-32 object-cover rounded"
                  />
                  <p className="text-xs text-gray-600 truncate">
                    {kycData.kycDocument?.name}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  {kycData.kycDocumentKey || kycData.kycDocumentUrl
                    ? content.kycDocuments.uploadedNoPreview
                    : content.kycDocuments.noDocument}
                </p>
              )}
            </div>

            {requiresBackSide(kycData.documentType) && (
              <div className="bg-card shadow-soft rounded-lg p-4">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  {content.kycDocuments.documentIdentityBack}
                </p>
                {kycData.kycDocumentBackPreview ? (
                  <div className="space-y-2">
                    <img
                      src={kycData.kycDocumentBackPreview}
                      alt="Verso de la pièce d'identité"
                      className="w-full h-32 object-cover rounded"
                    />
                    <p className="text-xs text-gray-600 truncate">
                      {kycData.kycDocumentBack?.name}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    {kycData.kycDocumentBackKey || kycData.kycDocumentBackUrl
                      ? content.kycDocuments.uploadedNoPreview
                      : content.kycDocuments.noDocument}
                  </p>
                )}
              </div>
            )}

            <div className="bg-card shadow-soft rounded-lg p-4">
              <p className="text-sm font-medium text-gray-700 mb-2">
                {content.kycDocuments.selfie}
              </p>
              {kycData.kycSelfiePreview ? (
                <div className="space-y-2">
                  <img
                    src={kycData.kycSelfiePreview}
                    alt="Selfie avec la pièce d'identité"
                    className="w-full h-32 object-cover rounded"
                  />
                  <p className="text-xs text-gray-600 truncate">
                    {kycData.kycSelfie?.name}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  {kycData.kycSelfieKey || kycData.kycSelfieUrl
                    ? content.kycDocuments.uploadedNoPreview
                    : content.kycDocuments.noSelfie}
                </p>
              )}
            </div>
          </div>
          )}
        </section>
      </div>

      {/* Parrainage sits between the recap and the policy checkbox: after the
          user has seen what they are submitting, before they commit to it. */}
      <ReferralCodeField />

      <div className="flex items-start gap-3 rounded-lg bg-card shadow-soft p-4">
        <Checkbox
          id="policy-accept"
          checked={policyAccepted}
          onCheckedChange={(checked) => setPolicyAccepted(checked === true)}
          className="mt-0.5"
        />
        <label
          htmlFor="policy-accept"
          className="text-sm text-gray-700 leading-snug cursor-pointer"
        >
          {/* Two links, not one: the sentence claims acceptance of both
              documents, so both have to be reachable from here. A single link
              to /terms meant the policy being accepted could not be opened —
              which is precisely the informed consent the law asks for. */}
          J'ai lu et j'accepte les{" "}
          <Link
            to="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-green-600 underline underline-offset-2 hover:text-green-700"
            onClick={(e) => e.stopPropagation()}
          >
            conditions d'utilisation
          </Link>{" "}
          et la{" "}
          <Link
            to="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-green-600 underline underline-offset-2 hover:text-green-700"
            onClick={(e) => e.stopPropagation()}
          >
            politique de confidentialité
          </Link>{" "}
          de la plateforme.
        </label>
      </div>

      <div className="flex flex-col-reverse gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={isSubmitting}
          className="w-full"
        >
          {content.buttons.back}
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!policyAccepted || isSubmitting || mutation.isPending}
          className="w-full"
        >
          {isSubmitting || mutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {content.buttons.submitting}
            </>
          ) : (
            content.buttons.confirm
          )}
        </Button>
      </div>
    </div>
  );
}
