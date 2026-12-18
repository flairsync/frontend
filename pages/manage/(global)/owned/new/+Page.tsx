'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { motion } from 'framer-motion';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useProfile } from "@/features/profile/useProfile";
import { cn } from "@/lib/utils";
import WorkHoursSelector from '@/components/management/create/WorkHoursSelector';
import BusinessTypeSelect from '@/components/management/create/BusinessTypeSelect';
import BusinessTagsInput from '@/components/management/create/BusinessTagsInput';
import BusinessPricingSelector from '@/components/management/create/BusinessPricingSelector';
import BusinessSocialLinksInput from '@/components/management/create/BusinessSocialLinksInput';
import { OpeningHours, OpeningPeriod } from '@/models/business/MyBusinessFullDetails';
import { PlatformCountry } from "@/models/shared/PlatformCountry";
import { ClientOnly } from 'vike-react/ClientOnly';
import { useBusinessTypes } from '@/features/business/types/useBusinessTypes';
import { BusinessTag } from '@/models/business/BusinessTag';
import { useBusinessOps } from '@/features/business/useBusinessOps';
import { useSubscriptionStore } from '@/features/subscriptions/SubscriptionStore';
import { LENIENT_URL_REGEX } from '@/utils/url-utils';
import LocationPicker from "@/components/management/create/BusinessLocationPicker"
import { TAX_ID_FORMAT_BY_COUNTRY } from "@/utils/taxId"
interface BusinessFormValues {
    name: string;
    description: string;
    type: string;
    tableCount: number;
    hasKitchen: boolean;
    workTimes: OpeningHours[];
    pricing: string;
    tags: BusinessTag[];
    links: any;
    location: {
        address: string;
        city: string;
        country: PlatformCountry | undefined;
        lat: number;
        lng: number;
    };
    autoSetup: boolean;
    taxIdNumber: string;
}



const NO_KITCHEN_TYPES = ['coffee_shop', 'bakery', 'coffee_drinks'];

const DEFAULT_OPEN = '09:00';
const DEFAULT_CLOSE = '22:00';

const initialHours: OpeningHours[] = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
].map((day) => new OpeningHours('', day, false, [new OpeningPeriod('', DEFAULT_OPEN, DEFAULT_CLOSE)]));


// Validation schema with Yup
function getValidationSchema(t: (key: string) => string) {
    return [
        // Step 1: Info
        Yup.object({
            name: Yup.string().required(t('create_business_page.errors.name_required')),
            // Backend's CreateBusinessDto.description is optional (KAN-97) — the wizard
            // required it anyway but never marked it with a '*' like Pricing/Tags, so it
            // looked optional while blocking Next. Made optional here to match what the
            // backend actually needs, rather than retrofit a required-field marker onto a
            // field nothing downstream needs filled in.
            description: Yup.string(),
            type: Yup.string().required(t('create_business_page.errors.type_required')),
            tableCount: Yup.number()
                .integer(t('create_business_page.errors.table_count_integer'))
                .min(1, t('create_business_page.errors.table_count_min'))
                .max(200, t('create_business_page.errors.table_count_max'))
                .required(t('create_business_page.errors.table_count_required')),
        }),
        // Step 2: Details
        Yup.object({
            workTimes: Yup.array().min(1, t('create_business_page.errors.work_times_required')).required(t('create_business_page.errors.work_times_required')),
            pricing: Yup.string().required(t('create_business_page.errors.pricing_required')),
            tags: Yup.array().min(1, t('create_business_page.errors.tags_required')).required(t('create_business_page.errors.tags_required')),
        }),
        // Step 3: Location
        Yup.object({
            location: Yup.object({
                address: Yup.string().required(t('create_business_page.errors.address_required')),
                city: Yup.string().required(t('create_business_page.errors.city_required')),
                country: Yup.object().nullable().required(t('create_business_page.errors.country_required')),
                lat: Yup.number().optional(),
                lng: Yup.number().optional(),
            }).required(t('create_business_page.errors.location_required')),
        }),
        // Step 4: Social
        Yup.object({
            links: Yup.object({
                instagram: Yup.string().optional().matches(LENIENT_URL_REGEX, { message: t('create_business_page.errors.social_link_invalid'), excludeEmptyString: true }),
                facebook: Yup.string().optional().matches(LENIENT_URL_REGEX, { message: t('create_business_page.errors.social_link_invalid'), excludeEmptyString: true }),
                website: Yup.string().optional().matches(LENIENT_URL_REGEX, { message: t('create_business_page.errors.social_link_invalid'), excludeEmptyString: true }),
            }).nullable(),
        }),
    ];
}

export default function CreateNewBusiness() {
    const { t } = useTranslation("management");
    const validationSchema = getValidationSchema(t);
    const { businessTypes } = useBusinessTypes();

    const {
        createdNewBusiness,
    } = useBusinessOps();

    const { openUpgradeModal } = useSubscriptionStore();

    const [step, setStep] = useState(0);
    // KAN-79: boundary for the Business Tags popover (step 2) so it stays clear of the
    // Back/Next row below it — that row is regular page content, not a viewport edge, so
    // Radix's own collision avoidance never saw it without an explicit boundary element.
    // Tracked as state (not just a ref) so the DOM node is available for render as soon as
    // it mounts, instead of staying null until some unrelated re-render picks it up.
    const stepContentRef = useRef<HTMLDivElement>(null);
    const [stepContentEl, setStepContentEl] = useState<HTMLDivElement | null>(null);
    useEffect(() => {
        setStepContentEl(stepContentRef.current);
    }, [step]);
    // KAN-78: Formik's SUBMIT_ATTEMPT reducer touches every field across the whole wizard
    // (all steps share one Formik instance) the moment Next is clicked on ANY step, not just
    // the fields that belong to the step being submitted. Gating required-field errors on
    // `touched` alone meant step 2's own required fields (pricing/tags) showed their errors
    // the instant the user arrived there, before they'd touched anything on that step — this
    // is what made tags required-but-broken before (P7) and reverted to optional. Track which
    // steps the user has actually tried to leave via Next, and only let that (or an explicit
    // blur, still covered by `touched`) reveal a required-field error.
    const [attemptedSteps, setAttemptedSteps] = useState<Set<number>>(new Set());
    // P1-6 (QA round 6, 2026-11-20): window.scrollTo below never actually moved anything —
    // this page lives inside the manage layout's own `overflow-y-auto` container
    // ((global)/+Layout.tsx), not the window, so the window was never the thing scrolled in
    // the first place. Steps 1/2/4 are short enough to rarely need a scroll reset to begin
    // with, which is why only step 3 (country/address/map) made the bug visible. Scrolling
    // this ref via scrollIntoView finds whatever the real scrolling ancestor is instead of
    // assuming it's the window.
    const topRef = useRef<HTMLDivElement>(null);
    // P1-10 (QA round 4, 2026-11-19): auto-set the kitchen default on every type change —
    // not just turn it off for no-kitchen types — until the user manually touches the
    // toggle, so switching Coffee Shop -> Restaurant restores it instead of leaving it off.
    const kitchenToggleTouchedRef = useRef(false);
    const totalSteps = 4;

    const stepNames = [
        t('create_business_page.step_names.basics'),
        t('create_business_page.step_names.hours'),
        t('create_business_page.step_names.location'),
        t('create_business_page.step_names.links'),
    ];

    // P1-12 (QA round 4, 2026-11-19): scroll to the top on every step change. Step 3's map
    // widget (BusinessLocationPicker, loaded client-only) mounts asynchronously and can grow
    // the page's height after this first scroll, pushing the viewport back down — the second,
    // delayed scroll (after its mount/transition settles) is a safety net for that.
    useEffect(() => {
        const scrollToTop = () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        scrollToTop();
        const timeout = setTimeout(scrollToTop, 350);
        return () => clearTimeout(timeout);
    }, [step]);

    const initialValues: BusinessFormValues = {
        name: '',
        description: '',
        type: '',
        tableCount: 10,
        hasKitchen: true,
        workTimes: initialHours,
        pricing: '',
        tags: [],
        links: {},
        location: {
            address: '',
            city: '',
            country: undefined,
            lat: 0,
            lng: 0
        },
        autoSetup: true,
        taxIdNumber: '',
    };

    const handleSubmit = (values: BusinessFormValues) => {
        createdNewBusiness(values, {
            onSuccess: () => {
                window.location.href = "/manage";
            },
            onError: (err: any) => {
                if (err?.response?.status === 403) {
                    openUpgradeModal(t('create_business_page.upgrade_prompt'));
                }
            }
        });
    };

    const nextStep = () => setStep((s) => Math.min(s + 1, totalSteps - 1));
    const prevStep = () => setStep((s) => Math.max(s - 1, 0));

    if (!businessTypes) {
        return (
            <div className="flex justify-center items-center h-screen">
                <p>{t('create_business_page.loading')}</p>
            </div>
        );
    }

    return (
        <div className="flex justify-center py-10 px-4" ref={topRef}>
            <Card className="w-full max-w-2xl shadow-xl rounded-2xl">
                <CardHeader className="text-center">
                    <CardTitle className="text-2xl font-bold">
                        {t('create_business_page.title')}
                    </CardTitle>
                </CardHeader>

                <CardContent>
                    <div className="flex justify-between text-xs text-zinc-500 mb-2">
                        {stepNames.map((name, index) => (
                            <span key={name} className={index === step ? "font-semibold text-primary" : undefined}>
                                {name}
                            </span>
                        ))}
                    </div>
                    {/* B9 (QA Test Report, 2026-11-18): step is 0-indexed, so dividing it directly by
                        totalSteps left the bar at 75% on the final step instead of 100% — it was
                        showing "steps completed before this one", not "progress including this one". */}
                    <Progress value={((step + 1) / totalSteps) * 100} className="mb-6" />

                    <Formik
                        initialValues={initialValues}
                        validationSchema={validationSchema[step]}
                        onSubmit={(values) => {
                            if (step === totalSteps - 1) {
                                handleSubmit(values);
                            } else {
                                nextStep();
                            }
                        }}
                    >
                        {({ setFieldValue, values, errors, touched }) => {
                          // Usability audit (QA Test Report follow-up, 2026-11-24): touched.location is a
                          // nested object (address/city/etc.) — touching any ONE subfield made the whole
                          // object truthy, so errors.location's first entry could render for a sibling
                          // subfield the user never touched. Only show an error for a subfield that is
                          // BOTH touched and actually invalid.
                          const locationErrorMessage = (() => {
                            if (!touched.location || !errors.location) return undefined;
                            if (typeof errors.location === 'string') return errors.location;
                            const touchedLoc = touched.location as Record<string, boolean>;
                            const errorsLoc = errors.location as Record<string, any>;
                            const [, message] = Object.entries(errorsLoc).find(([key]) => touchedLoc[key]) ?? [];
                            return Array.isArray(message) ? message.flat()[0] : message;
                          })();

                          return (
                            <Form>
                                <motion.div
                                    ref={stepContentRef}
                                    key={step}
                                    initial={{ opacity: 0, x: 30 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -30 }}
                                    transition={{ duration: 0.3 }}
                                    className="space-y-4"
                                >
                                    {/* === Step 1 === */}
                                    {step === 0 && (
                                        <>
                                            <div>
                                                <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step1.name_label')}</label>
                                                <Field
                                                    as={Input}
                                                    name="name"
                                                    placeholder={t('create_business_page.step1.name_placeholder')}
                                                    className="mt-1"
                                                />
                                                <ErrorMessage
                                                    name="name"
                                                    component="p"
                                                    className="text-red-500 text-xs mt-1"
                                                />
                                            </div>

                                            <div>
                                                <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step1.description_label')}</label>
                                                <Field
                                                    as={Textarea}
                                                    name="description"
                                                    placeholder={t('create_business_page.step1.description_placeholder')}
                                                    className="mt-1"
                                                />
                                                <ErrorMessage
                                                    name="description"
                                                    component="p"
                                                    className="text-red-500 text-xs mt-1"
                                                />
                                            </div>

                                            <div>
                                                <label className="font-medium text-sm text-zinc-600 mb-1 block">{t('create_business_page.step1.type_label')}</label>
                                                <BusinessTypeSelect
                                                    types={businessTypes}
                                                    onChange={(newValue: string) => {
                                                        setFieldValue("type", newValue);
                                                        if (kitchenToggleTouchedRef.current) return;
                                                        const typeName = businessTypes?.find(t => t.id === newValue)?.name ?? '';
                                                        setFieldValue("hasKitchen", !NO_KITCHEN_TYPES.includes(typeName));
                                                    }}
                                                    value={values.type}
                                                />
                                                <ErrorMessage
                                                    name="type"
                                                    component="p"
                                                    className="text-red-500 text-xs mt-1"
                                                />
                                            </div>

                                            <div className="flex gap-4">
                                                <div className="flex-1">
                                                    <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step1.table_count_label')}</label>
                                                    <Field
                                                        as={Input}
                                                        name="tableCount"
                                                        type="number"
                                                        min={1}
                                                        max={200}
                                                        className="mt-1"
                                                    />
                                                    <ErrorMessage
                                                        name="tableCount"
                                                        component="p"
                                                        className="text-red-500 text-xs mt-1"
                                                    />
                                                </div>

                                                <div className="flex flex-col justify-center gap-1 pt-1">
                                                    <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step1.has_kitchen_label')}</label>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            kitchenToggleTouchedRef.current = true;
                                                            setFieldValue("hasKitchen", !values.hasKitchen);
                                                        }}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${values.hasKitchen ? 'bg-primary' : 'bg-zinc-300'}`}
                                                    >
                                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${values.hasKitchen ? 'translate-x-6' : 'translate-x-1'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    {/* === Step 2 === */}
                                    {step === 1 && (
                                        <>
                                            <div>
                                                <label className="font-medium text-sm text-zinc-600 mb-2 block">{t('create_business_page.step2.work_times_label')}</label>
                                                <WorkHoursSelector
                                                    value={values.workTimes}
                                                    onChange={(newValue: OpeningHours[]) => {
                                                        setFieldValue("workTimes", newValue);
                                                    }}
                                                />
                                                <ErrorMessage
                                                    name="workTimes"
                                                    component="p"
                                                    className="text-red-500 text-xs mt-1"
                                                />
                                            </div>

                                            <div className="pt-4">
                                                <label className="font-medium text-sm text-zinc-600 mb-2 block">
                                                    {t('create_business_page.step2.pricing_label')}
                                                    <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                                                </label>
                                                <BusinessPricingSelector
                                                    onChange={(val: string) => {
                                                        setFieldValue("pricing", val);
                                                    }}
                                                    value={values.pricing}
                                                />
                                                {(attemptedSteps.has(step) || touched.pricing) && errors.pricing && (
                                                    <p className="text-red-500 text-xs mt-1">{errors.pricing as string}</p>
                                                )}
                                            </div>

                                            <div className="pt-4">
                                                <label className="font-medium text-sm text-zinc-600 mb-2 block">
                                                    {t('create_business_page.step2.tags_label')}
                                                    <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                                                </label>
                                                <BusinessTagsInput
                                                    onChange={(tags: BusinessTag[]) => {
                                                        setFieldValue("tags", tags);
                                                    }}
                                                    value={values.tags}
                                                    collisionBoundaryEl={stepContentEl}
                                                />
                                                {(attemptedSteps.has(step) || touched.tags) && errors.tags && (
                                                    <p className="text-red-500 text-xs mt-1">{errors.tags as string}</p>
                                                )}
                                            </div>
                                        </>
                                    )}

                                    {/* === Step 3 === */}
                                    {step === 2 && (
                                        <div className="space-y-4 pt-2">
                                            <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step3.location_label')}</label>
                                            <ClientOnly>
                                                <LocationPicker
                                                    value={values.location}
                                                    onChange={(loc: any) => setFieldValue("location", loc)}
                                                />
                                            </ClientOnly>
                                            {locationErrorMessage && (
                                                <p className="text-red-500 text-xs font-medium">
                                                    {locationErrorMessage}
                                                </p>
                                            )}

                                            {/* KAN-85: no country ever got a setup-time Tax ID prompt —
                                                it was only reachable afterward via Settings → Tax
                                                Configuration, so a brand-new owner could start taking
                                                orders with no Tax ID set at all. Optional here (not
                                                every country requires one to operate, see
                                                FISCAL_ID_REQUIRED_COUNTRIES) — a nudge, not a blocker,
                                                reusing the same per-country copy/format as the Settings
                                                field so it reads identically wherever it's shown. */}
                                            {values.location.country?.code && TAX_ID_FORMAT_BY_COUNTRY[values.location.country.code] && (
                                                <div className="pt-2">
                                                    <label className="font-medium text-sm text-zinc-600 mb-2 block">
                                                        {t(`settings_page.tax.fiscal_id.${values.location.country.code}.label`)}
                                                        <span className="text-zinc-400 font-normal ml-1">{t('create_business_page.optional_suffix', '(optional)')}</span>
                                                    </label>
                                                    <Field
                                                        as={Input}
                                                        name="taxIdNumber"
                                                        placeholder={t(`settings_page.tax.fiscal_id.${values.location.country.code}.placeholder`)}
                                                        value={values.taxIdNumber}
                                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFieldValue("taxIdNumber", e.target.value)}
                                                    />
                                                    <p className="text-xs text-muted-foreground mt-1">
                                                        {t(`settings_page.tax.fiscal_id.${values.location.country.code}.helper`)}
                                                    </p>
                                                    {!!values.taxIdNumber && !TAX_ID_FORMAT_BY_COUNTRY[values.location.country.code].test(values.taxIdNumber.trim()) && (
                                                        <p className="text-amber-600 text-xs mt-1">
                                                            {t('create_business_page.step3.tax_id_format_hint', "That doesn't look like a valid Tax ID for this country — you can fix it later in Settings.")}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* === Step 4 === */}
                                    {step === 3 && (
                                        <div className="space-y-4 pt-2">
                                            <label className="font-medium text-sm text-zinc-600">{t('create_business_page.step4.social_links_label')}</label>
                                            <BusinessSocialLinksInput
                                                onChange={(links: any) => {
                                                    setFieldValue("links", links)
                                                }}
                                                values={values.links}
                                            />
                                            <ErrorMessage
                                                name="links.instagram"
                                                component="p"
                                                className="text-red-500 text-xs mt-1"
                                            />
                                            <ErrorMessage
                                                name="links.facebook"
                                                component="p"
                                                className="text-red-500 text-xs mt-1"
                                            />
                                            <ErrorMessage
                                                name="links.website"
                                                component="p"
                                                className="text-red-500 text-xs mt-1"
                                            />

                                            <button
                                                type="button"
                                                onClick={() => setFieldValue("autoSetup", !values.autoSetup)}
                                                className={`w-full flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${values.autoSetup ? 'border-primary bg-primary/5' : 'border-zinc-200 hover:border-zinc-300'}`}
                                            >
                                                <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${values.autoSetup ? 'border-primary bg-primary' : 'border-zinc-300'}`}>
                                                    {values.autoSetup && (
                                                        <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none">
                                                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-sm text-zinc-800 flex items-center gap-2">
                                                        {t('create_business_page.step4.auto_setup_title')}
                                                        <span className="text-[10px] font-semibold uppercase tracking-wide text-primary bg-primary/10 rounded-full px-2 py-0.5">{t('create_business_page.step4.recommended_badge')}</span>
                                                    </p>
                                                    <p className="text-xs text-zinc-500 mt-0.5">{t('create_business_page.step4.auto_setup_desc')}</p>
                                                </div>
                                            </button>
                                        </div>
                                    )}
                                </motion.div>

                                {/* === Buttons === */}
                                <div className="flex justify-between mt-8">
                                    {step > 0 ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={prevStep}
                                            className="w-32"
                                        >
                                            {t('create_business_page.back')}
                                        </Button>
                                    ) : (
                                        <div />
                                    )}

                                    <Button
                                        type="submit"
                                        className="w-32"
                                        onClick={() => setAttemptedSteps((prev) => new Set(prev).add(step))}
                                    >
                                        {step === totalSteps - 1 ? t('create_business_page.create') : t('create_business_page.next')}
                                    </Button>
                                </div>
                            </Form>
                          );
                        }}
                    </Formik>
                </CardContent>
            </Card>
        </div>
    );
}
