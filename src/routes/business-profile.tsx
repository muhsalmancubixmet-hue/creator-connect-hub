import { createFileRoute } from "@tanstack/react-router";
import { Building2, Globe, Loader2, Mail, MapPin, Phone, Save, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useQueryClient } from "@tanstack/react-query";
import { AppShell, PageHeader } from "@/components/business/AppShell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BUSINESS_PROFILE_QUERY_KEY, useAuth } from "@/lib/auth-context";
import {
  updateBusinessProfile,
  uploadBusinessMedia,
  type BusinessProfileData,
} from "@/lib/business-api";

export const Route = createFileRoute("/business-profile")({
  head: () => ({
    meta: [
      { title: "Business Profile — Influencers.com Business" },
      {
        name: "description",
        content:
          "Manage the business profile creators see: logo, description, categories, contact and social accounts.",
      },
      { property: "og:title", content: "Business Profile — Influencers.com Business" },
      { property: "og:description", content: "The profile creators see when you reach out." },
    ],
  }),
  component: BusinessProfile,
});

interface BusinessFormState {
  name: string;
  handle: string;
  type: string;
  description: string;
  website: string;
  location: string;
  contactPerson: string;
  email: string;
  phone: string;
  logo: string;
}

const emptyForm: BusinessFormState = {
  name: "",
  handle: "",
  type: "",
  description: "",
  website: "",
  location: "",
  contactPerson: "",
  email: "",
  phone: "",
  logo: "",
};

function BusinessProfile() {
  const queryClient = useQueryClient();
  const { business, refreshProfile } = useAuth();
  const [form, setForm] = useState<BusinessFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (business) {
      setForm({
        name: business.company_name || "",
        handle: business.handle || "",
        type: business.business_type || "",
        description: business.about || "",
        website: business.website || "",
        location:
          business.location ||
          business.hq_location_details?.full_path ||
          business.hq_location_details?.name ||
          (typeof business.hq_location === "object"
            ? business.hq_location?.full_path || business.hq_location?.name
            : "") ||
          "",
        contactPerson: business.contact_name || "",
        email: business.contact_email || "",
        phone: business.contact_phone || "",
        logo: business.logo_url || "",
      });
    }
  }, [business]);

  const set = (k: keyof BusinessFormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await uploadBusinessMedia(file, "LOGO");
      setForm((prev) => ({ ...prev, logo: res.url }));
      const updated = await updateBusinessProfile({ logo_url: res.url });
      queryClient.setQueryData(BUSINESS_PROFILE_QUERY_KEY, updated);
      await refreshProfile();
      toast.success("Business logo updated!");
    } catch (err: any) {
      toast.error("Failed to upload logo: " + (err?.response?.data?.detail || err.message));
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateBusinessProfile({
        company_name: form.name.trim(),
        ...(form.handle.trim() ? { handle: form.handle.trim() } : {}),
        business_type: form.type.trim(),
        about: form.description.trim(),
        website: form.website.trim(),
        location: form.location.trim(),
        contact_name: form.contactPerson.trim(),
        contact_email: form.email.trim(),
        contact_phone: form.phone.trim(),
        ...(form.logo ? { logo_url: form.logo } : {}),
      } as Partial<BusinessProfileData>);
      queryClient.setQueryData(BUSINESS_PROFILE_QUERY_KEY, updated);
      await refreshProfile();
      toast.success("Business profile updated successfully!");
    } catch (e: any) {
      toast.error("Failed to update profile: " + (e?.response?.data?.detail || e.message));
    } finally {
      setSaving(false);
    }
  };

  const initials = (form.name || "B").slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <PageHeader
        title="Business Profile"
        subtitle="This is what creators see when you contact them."
        actions={
          <Button disabled={saving} className="rounded-xl" onClick={handleSave}>
            <Save className="size-4" /> {saving ? "Saving..." : "Save changes"}
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="card-elevated p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 flex items-center gap-4">
              <Avatar className="size-20 rounded-2xl shadow-soft">
                <AvatarImage
                  src={form.logo}
                  alt={form.name || "Business logo"}
                  className="object-cover"
                />
                <AvatarFallback className="rounded-2xl text-lg font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleUploadLogo}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  disabled={uploadingLogo}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="size-4" /> Change logo
                    </>
                  )}
                </Button>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  JPG, PNG or WebP recommended.
                </p>
              </div>
            </div>
            <div>
              <Label htmlFor="name">Business name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Your company or brand name"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="handle">Public @handle (for mentions &amp; Collabs)</Label>
              <Input
                id="handle"
                placeholder="your_brand_handle"
                value={form.handle}
                onChange={(e) => set("handle", e.target.value.replace(/^@/, ""))}
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="type">Business type</Label>
              <Input
                id="type"
                value={form.type}
                onChange={(e) => set("type", e.target.value)}
                placeholder="e.g. Food & Beverage, Retail, SaaS"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="loc">Location</Label>
              <Input
                id="loc"
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                placeholder="City, Country"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="about">Description</Label>
              <Textarea
                id="about"
                rows={4}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Describe your brand, products, and typical creator collaborations..."
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="web">Website</Label>
              <Input
                id="web"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
                placeholder="https://yourbrand.com"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="contact">Contact person</Label>
              <Input
                id="contact"
                value={form.contactPerson}
                onChange={(e) => set("contactPerson", e.target.value)}
                placeholder="Primary contact name"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="email">Contact email</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="contact@yourbrand.com"
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="+91 ..."
                className="mt-1.5 rounded-xl"
              />
            </div>
          </div>
        </div>

        <div className="card-elevated overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3 text-sm font-medium text-muted-foreground">
            <span>Public business profile preview</span>
            {business?.verification_status && (
              <Badge variant="secondary" className="rounded-full text-[11px]">
                {business.verification_status}
              </Badge>
            )}
          </div>
          <div className="gradient-hero p-6">
            <Avatar className="size-16 rounded-2xl border-4 border-card shadow-soft">
              <AvatarImage src={form.logo} alt={form.name || "Logo"} className="object-cover" />
              <AvatarFallback className="rounded-2xl font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <h2 className="mt-3 font-display text-xl font-semibold">
              {form.name || "Your Business Name"}
            </h2>
            {form.handle && <p className="text-xs text-muted-foreground">@{form.handle}</p>}
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Building2 className="size-4" /> {form.type || "Business category not set"}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {form.description || "Add a brand description so creators understand your campaigns."}
            </p>
            <dl className="mt-4 space-y-2 text-sm text-muted-foreground">
              {form.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 shrink-0" /> {form.location}
                </div>
              )}
              {form.website && (
                <div className="flex items-center gap-2">
                  <Globe className="size-4 shrink-0" /> {form.website}
                </div>
              )}
              {form.email && (
                <div className="flex items-center gap-2">
                  <Mail className="size-4 shrink-0" /> {form.email}
                </div>
              )}
              {form.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0" /> {form.phone}
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
