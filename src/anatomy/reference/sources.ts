import type { Cite } from "./schema.js";

// The source registry (DESIGN.md §9). Every number in the anatomy cites one of
// these, and each says what we may do with it:
//   ship-asset      files from it may be committed and shipped (pinned, with a checksum);
//   ship-numbers    facts and numbers from it may be shipped, cited, never its files;
//   reference-only  used by local validation scripts only, from a git-ignored cache;
//   view-only       may be looked at by a person; nothing from it enters the repo.
// `status` is honest about what has been checked: a citation and its numbers
// count as `verified` only once read against the source itself. A `measured`
// value may only cite a verified or in-hand source (rule checked by the tests).

export type SourceUse = "ship-asset" | "ship-numbers" | "reference-only" | "view-only";

export interface Source {
  citation: string;
  url: string;
  doi?: string;
  /** "CC0-1.0", "public-domain", "MIT-Use-Agreement", "CC-BY-SA-2.1-JP", "proprietary"… */
  licence: string;
  use: SourceUse;
  /** verified: citation, licence and the numbers we use were checked against the source; in-hand: we have it but haven't checked every number used; to-verify: not yet obtained or checked. */
  status: "verified" | "in-hand" | "to-verify";
  /** ISO date the source (or its file) was retrieved or last checked. */
  retrieved?: string;
  pinned?: { version: string; file?: string; sha256?: string };
  notes?: string;
  /** Release-blocked: why no published release may ship values from this source yet. The values may stay in the
   *  working tree while the block is open; a release gate requires `releaseBlockers()` of its shipped citations to be empty. */
  blocked?: string;
}

export const SOURCES = {
  authored: {
    citation: "PixelWizards Gym Motion: values authored for this project where no source gives the number; always cited with basis \"estimated\" and a note on how it was chosen.",
    url: "docs/anatomy/DESIGN.md", licence: "project", use: "ship-numbers", status: "verified",
  },
  ansur2: {
    citation: "Gordon CC, Blackwell CL, Bradtmiller B, et al. 2012 Anthropometric Survey of U.S. Army Personnel: Methods and Summary Statistics. Technical Report NATICK/TR-15/007, U.S. Army Natick Soldier RD&E Center, 2014. Public data files: ANSUR II Male and Female (4,082 men, 1,986 women).",
    url: "https://www.openlab.psu.edu/ansur2/", licence: "public-domain", use: "ship-numbers", status: "verified", retrieved: "2026-11-07",
    pinned: { version: "ANSUR II public release", file: "ANSUR_II_MALE_Public.csv; ANSUR_II_FEMALE_Public.csv", sha256: "0547aea0170e5293de519389981135e75803f02e6d40c77ace740decc0caac64; ed7e800aa97a4d42f8286b988be2fe1883a2e789588169db959864b707d1757a" },
    notes: "US Army personnel measured 2010–12: fitness-screened, BMI range truncated, few heavy or older subjects, ages 17–58, a military ethnic mix. Used for skeletal proportions and their correlations; its girths validate average and fit bodies only (DESIGN.md §8.2). The CSVs are not committed; scripts/anatomy/derive-ansur.mjs derives the shipped statistics from them.",
  },
  "ansur2-handbook": {
    citation: "Hotzman J, Gordon CC, Bradtmiller B, et al. Measurer's Handbook: US Army and Marine Corps Anthropometric Surveys, 2010–2011. Technical Report NATICK/TR-11/017, 2011.",
    url: "https://www.openlab.psu.edu/ansur2/", licence: "public-domain", use: "ship-numbers", status: "to-verify",
    notes: "Definitions of the ANSUR II measurements and the landmarks they are taken from.",
  },
  isak: {
    citation: "Stewart A, Marfell-Jones M, Olds T, de Ridder H. International Standards for Anthropometric Assessment. ISAK, 2011.",
    url: "https://www.isak.global/", licence: "proprietary (definitions cited as facts)", use: "ship-numbers", status: "to-verify",
    notes: "Landmark definitions (acromiale, radiale, iliocristale, iliospinale, trochanterion…). Definitions are paraphrased and cited, never copied.",
  },
  "nhanes-bmx": {
    citation: "Centers for Disease Control and Prevention, National Center for Health Statistics. National Health and Nutrition Examination Survey: Body Measures (BMX) data files.",
    url: "https://wwwn.cdc.gov/nchs/nhanes/", licence: "public-domain", use: "ship-numbers", status: "to-verify",
    notes: "US civilians across wide age and BMI ranges; calibrates adiposity beyond ANSUR's range (DESIGN.md §8.2).",
  },
  "makehuman-hm08": {
    citation: "MakeHuman Community. MakeHuman 1.3.0, base mesh hm08 (makehuman/data/3dobjs/base.obj).",
    url: "https://github.com/makehumancommunity/makehuman/tree/v1.3.0", licence: "CC0-1.0", use: "ship-asset", status: "verified", retrieved: "2026-11-07",
    pinned: { version: "v1.3.0", file: "makehuman/data/3dobjs/base.obj", sha256: "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c" },
    notes: "Topology template only (DESIGN.md §0, §6). CC0 header in the file; credited in NOTICE.md although CC0 does not require it.",
  },
  "opensim-rajagopal2016": {
    citation: "Rajagopal A, Dembia CL, DeMers MS, Delp DD, Hicks JL, Delp SL. Full-body musculoskeletal model for muscle-driven simulation of human gait. IEEE Trans Biomed Eng 2016;63(10):2068–2079. Model file Rajagopal2016.osim as distributed in opensim-org/opensim-models.",
    url: "https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Models/Rajagopal", doi: "10.1109/TBME.2016.2586891", licence: "MIT-Use-Agreement (SimTK's label for the project's downloads; agreement text not yet read; the opensim-models repository and the .osim file state no licence)", use: "ship-numbers", status: "in-hand", retrieved: "2026-11-07",
    pinned: { version: "opensim-models d9b05d470b1a481c222372c85b75772faf8f7792", file: "Models/Rajagopal/Rajagopal2016.osim", sha256: "3f5c5f23e486073f2ad2aa4a4967ffe2fcdd582b1e355512bc54f70c36376bf4" },
    notes: "No number from it is in the records or the code any more (F15, 2026-12-15: the hip and thigh numbers come from Miller 2024 and Ward 2009). Earlier local commits still hold its numbers. Was: hip and thigh max isometric force, optimal fibre length and pennation. Its fibre lengths follow Ward 2009 and its forces Handsfield 2014 volumes. Later: attachment, via and wrapping points; moment-arm comparisons (DESIGN.md §11.5). The file is not committed. This copy is opensim-models' modification of SimTK's FullBodyModel-4.0 (2018-10-12): converted to the OpenSim 4.5 file format, fiber_damping set to 0.1 (Models/Rajagopal/README.txt).",
    blocked: "F15: redistribution and derivative-data permissions not verified. SimTK (simtk.org/projects/full_body) labels the downloads \"MIT Use Agreement\" but its text has not been read; opensim-models has no LICENSE file and the .osim states none. Until the agreement is read and permits redistributing derived numbers (with its attribution terms met), no release ships these numbers.",
  },
  "opensim-arm26": {
    citation: "OpenSim Arm26 model (arm26.osim), adapted from Holzbaur KRS, Murray WM, Delp SL, Ann Biomed Eng 2005;33(6):829–840, as distributed in opensim-org/opensim-models.",
    url: "https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Models/Arm26", licence: "CC-BY-3.0", use: "ship-numbers", status: "in-hand", retrieved: "2026-11-07",
    pinned: { version: "opensim-models d9b05d470b1a481c222372c85b75772faf8f7792", file: "Models/Arm26/arm26.osim", sha256: "e2224d0044eb393b05d64926c3fa1682c451a9adc7f510e5517ef9958d3d41b9" },
    notes: "Elbow muscles (triceps' three heads, biceps' two heads, brachialis): max isometric force, optimal fibre length, pennation. The file's credits give CC BY 3.0 and the Holzbaur 2005 origin; attribution in NOTICE.md. The file is not committed.",
  },
  ward2009: {
    citation: "Ward SR, Eng CM, Smallwood LH, Lieber RL. Are current measurements of lower extremity muscle architecture accurate? Clin Orthop Relat Res 2009;467(4):1074–1082.",
    url: "https://doi.org/10.1007/s11999-008-0594-8", doi: "10.1007/s11999-008-0594-8", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-15",
    notes: "Fibre length, pennation and PCSA for 27 lower-limb muscles from 21 cadavers. Table 3 read from PMC2650051 (author manuscript). Shipped: the hip and thigh muscles' normalised fibre length and pennation, and mass ratios used to share a Miller 2024 volume (src/anatomy/reference/muscles/build.ts). Facts cited; no text or table reproduced.",
  },
  miller2024: {
    citation: "Miller R, Balshaw TG, Massey GJ, Maeo S, Lanza MB, Haug B, Johnston M, Allen SJ, Folland JP. Sex differences in muscle morphology between male and female sprinters. J Appl Physiol 2024. PMC11365543.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11365543/", doi: "10.1152/japplphysiol.00009.2023", licence: "CC-BY-4.0", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-15",
    notes: "MRI muscle volumes of trained sprinters (31 men, 1.78 ± 0.06 m; 22 women, 1.68 ± 0.06 m; Table 1). Shipped: the men's mean unilateral volumes of the hip and thigh muscles (Table 2), in src/anatomy/reference/muscles/build.ts, and the men's mean stature as the volumes' reference stature. A trained cohort, accepted for F15 (2026-12-15 ruling); muscularity variation is Phase 5's.",
  },
  arnold2010: {
    citation: "Arnold EM, Ward SR, Lieber RL, Delp SL. A model of the lower limb for analysis of human movement. Ann Biomed Eng 2010;38(2):269–279.",
    url: "https://doi.org/10.1007/s10439-009-9852-5", doi: "10.1007/s10439-009-9852-5", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
  },
  holzbaur2005: {
    citation: "Holzbaur KRS, Murray WM, Delp SL. A model of the upper extremity for simulating musculoskeletal surgery and analyzing neuromuscular control. Ann Biomed Eng 2005;33(6):829–840.",
    url: "https://doi.org/10.1007/s10439-005-3320-7", doi: "10.1007/s10439-005-3320-7", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
  },
  holzbaur2007: {
    citation: "Holzbaur KRS, Murray WM, Gold GE, Delp SL. Upper limb muscle volumes in adult subjects. J Biomech 2007;40(4):742–749.",
    url: "https://doi.org/10.1016/j.jbiomech.2006.11.011", doi: "10.1016/j.jbiomech.2006.11.011", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
  },
  langenderfer2004: {
    citation: "Langenderfer J, Jerabek SA, Thangamani VB, Kuhn JE, Hughes RE. Musculoskeletal parameters of muscles crossing the shoulder and elbow and the effect of sarcomere length sample size on estimation of optimal muscle length. Clin Biomech 2004;19(7):664–670.",
    url: "https://doi.org/10.1016/j.clinbiomech.2004.04.009", doi: "10.1016/j.clinbiomech.2004.04.009", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
  },
  handsfield2014: {
    citation: "Handsfield GG, Meyer CH, Hart JM, Abel MF, Blemker SS. Relationships of 35 lower limb muscles to height and body mass quantified using MRI. J Biomech 2014;47(3):631–638.",
    url: "https://doi.org/10.1016/j.jbiomech.2013.12.002", doi: "10.1016/j.jbiomech.2013.12.002", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
  },
  "lieber-friden2000": {
    citation: "Lieber RL, Fridén J. Functional and clinical significance of skeletal muscle architecture. Muscle Nerve 2000;23(11):1647–1666.",
    url: "https://doi.org/10.1002/1097-4598(200011)23:11<1647::AID-MUS1>3.0.CO;2-M", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Architecture definitions: PCSA = V·cos θ / L_f (DESIGN.md §3.2).",
  },
  "mobl-arms": {
    citation: "Saul KR, Hu X, Goehler CM, et al. Benchmarking of dynamic simulation predictions in two software platforms using an upper limb musculoskeletal model. Comput Methods Biomech Biomed Engin 2015;18(13):1445–1458.",
    url: "https://simtk.org/projects/upexdyn", doi: "10.1080/10255842.2014.916698", licence: "to verify", use: "reference-only", status: "to-verify",
    notes: "Held as reference-only until its licence is checked; may become ship-numbers then.",
  },
  "stephan-ttable": {
    citation: "Stephan CN, Simpson EK. Facial soft tissue depths in craniofacial identification (part I): an analytical review of the published adult data. J Forensic Sci 2008;53(6):1257–1272.",
    url: "https://doi.org/10.1111/j.1556-4029.2008.00852.x", doi: "10.1111/j.1556-4029.2008.00852.x", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Soft-tissue depths over facial landmarks.",
  },
  "durnin-womersley1974": {
    citation: "Durnin JVGA, Womersley J. Body fat assessed from total body density and its estimation from skinfold thickness: measurements on 481 men and women aged from 16 to 72 years. Br J Nutr 1974;32(1):77–97.",
    url: "https://doi.org/10.1079/BJN19740060", doi: "10.1079/BJN19740060", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Skinfold sites and their relation to body fat; soft-tissue depths over trunk and limb landmarks.",
  },
  "perez-chirinos2018": {
    citation: "Pérez-Chirinos Buxadé C, et al. Assessing subcutaneous adipose tissue by simple and portable field instruments: skinfolds versus A-mode ultrasound measurements. PLoS ONE 2018;13(11):e0205226 (65 men, 19 women; Table 3: skinfold and ultrasound thickness by site; regressions of ultrasound on skinfold).",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6264474/", doi: "10.1371/journal.pone.0205226", licence: "CC-BY (open access; numbers cited as facts)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "Numbers read from the PMC page text by a fetch tool (Table 1, Table 3), not yet checked against the PDF. Subcutaneous thickness (A-mode ultrasound, no compression) at triceps, subscapular, iliac crest, abdominal, front thigh and medial calf.",
  },
  freedman2016: {
    citation: "Freedman DS, Zemel BS, Ogden CL. Secular trends for skinfolds differ from those for BMI and waist circumference among adults examined in NHANES from 1988–1994 through 2009–2010. Am J Clin Nutr 2016;105(1):169–176 (Table 2: age-standardised mean triceps and subscapular skinfolds by sex).",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5310687/", doi: "10.3945/ajcn.116.135574", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "NHANES US-civilian adult skinfold means (a published summary of the NHANES data, in place of the XPT files). Numbers read from the PMC page text by a fetch tool.",
  },
  shen2009: {
    citation: "Shen W, Punyanitya M, Silva AM, Chen J, Gallagher D, Sardinha LB, Allison DB, Heymsfield SB. Sexual dimorphism of adipose tissue distribution across the lifespan: a cross-sectional whole-body magnetic resonance imaging study. Nutr Metab (Lond) 2009;6:17 (adults: 164 men, 188 women; subcutaneous and visceral adipose tissue volumes).",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2678136/", doi: "10.1186/1743-7075-6-17", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "Whole-body MRI: SAT 16.5 ± 6.9 L (men), 23.7 ± 11.1 L (women); VAT 2.1 ± 1.8 and 1.4 ± 1.2 L; BMI 25.6 ± 3.7 and 25.5 ± 5.4. Numbers read from the PMC page text by a fetch tool.",
  },
  heo2012: {
    citation: "Heo M, Faith MS, Pietrobelli A, Heymsfield SB. Percentage of body fat cutoffs by sex, age, and race-ethnicity in the US adult population from NHANES 1999–2004. Am J Clin Nutr 2012;95(3):594–602 (DXA body-fat percentage at BMI 18.5, 25, 30, 35, 40).",
    url: "https://pubmed.ncbi.nlm.nih.gov/22301924/", doi: "10.3945/ajcn.111.025171", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "At BMI 25: 22.6–28.0% (men) and 35.0–40.2% (women) across age and race-ethnicity groups. Numbers read from the abstract through Europe PMC.",
  },
  finnoff2015: {
    citation: "Finnoff JT, Hall MM, Sayeed YA, Smith J. Sonographic evaluation of the plantar heel in asymptomatic endurance runners. J Ultrasound Med 2015;34(10):1861–1871.",
    url: "https://stacks.cdc.gov/view/cdc/203697", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "Uncompressed heel pad 13.8 / 13.7 mm (right / left) in runners; compressibility index 0.51 / 0.53. The paper also quotes an earlier reference range of 12–28 mm (average 18 mm) and compressibility 0.45–0.75; that earlier study was not itself read.",
  },
  sanchez2025: {
    citation: "Sánchez-Rodríguez R, Ponce-Barrero A, Fontán-Jiménez M, Cáceres-Madrid MV, Fragua-Blanca R, García-Maqueda V. Preliminary reference values for plantar fat pad thickness beneath the metatarsal heads and its relationship with body mass index. Healthcare 2025;13(24):3219.",
    url: "https://www.mdpi.com/2227-9032/13/24/3219", doi: "10.3390/healthcare13243219", licence: "CC-BY (open access; numbers cited as facts)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "Ultrasound, non-weight-bearing, 35 young adults (18 women, 17 men): metatarsal-head plantar pad 5.8–7.1 mm overall, men a little thicker. Numbers read from the page text by a fetch tool.",
  },
  muller2016: {
    citation: "Müller W, Lohman TG, Stewart AD, et al. Subcutaneous fat patterning in athletes: selection of appropriate sites and standardisation of a novel ultrasound measurement technique. Br J Sports Med 2016;50(1):45–54.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4717413/", doi: "10.1136/bjsports-2015-095641", licence: "copyright (facts cited)", use: "ship-numbers", status: "in-hand", retrieved: "2026-12-18",
    notes: "Defines the eight standard ultrasound sites (upper and lower abdomen, erector spinae, distal triceps, brachioradialis, lateral and front thigh, medial calf). Only single-athlete site values are printed in the text read (one gymnast: lower abdomen 8.30 mm, upper abdomen 4.26 mm); no group means by sex. Störchle et al.'s group tables were not obtainable.",
  },
  "grays-anatomy": {
    citation: "Standring S (ed.). Gray's Anatomy: The Anatomical Basis of Clinical Practice, 42nd ed. Elsevier, 2020.",
    url: "https://www.elsevier.com/", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Attachments, layers, compartments and landmark definitions, cited as facts by chapter.",
  },
  bell1990: {
    citation: "Bell AL, Pedersen DR, Brand RA. A comparison of the accuracy of several hip center location prediction methods. J Biomech 1990;23(6):617–621.",
    url: "https://doi.org/10.1016/0021-9290(90)90054-7", doi: "10.1016/0021-9290(90)90054-7", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Hip joint centre from the two ASISs: 36% of their distance lateral, 30% inferior, 19% posterior of their midpoint (the coefficients as commonly quoted; to check against the paper).",
  },
  wu2002: {
    citation: "Wu G, Siegler S, Allard P, et al. ISB recommendation on definitions of joint coordinate system of various joints for the reporting of human joint motion, part I: ankle, hip, and spine. J Biomech 2002;35(4):543–548.",
    url: "https://doi.org/10.1016/S0021-9290(01)00222-6", doi: "10.1016/S0021-9290(01)00222-6", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Joint centres of the lower limb as midpoints of bony landmarks (knee: epicondyles; ankle: malleoli).",
  },
  wu2005: {
    citation: "Wu G, van der Helm FCT, Veeger HEJ, et al. ISB recommendation on definitions of joint coordinate systems of various joints for the reporting of human joint motion, part II: shoulder, elbow, wrist and hand. J Biomech 2005;38(5):981–992.",
    url: "https://doi.org/10.1016/j.jbiomech.2004.05.042", doi: "10.1016/j.jbiomech.2004.05.042", licence: "copyright (facts cited)", use: "ship-numbers", status: "to-verify",
    notes: "Joint centres of the upper limb as midpoints of bony landmarks (elbow: epicondyles; wrist: styloids).",
  },
  bodyparts3d: {
    citation: "Mitsuhashi N, Fujieda K, Tamura T, et al. BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Res 2009;37:D782–D785.",
    url: "https://lifesciencedb.jp/bp3d/", doi: "10.1093/nar/gkn613", licence: "CC-BY-SA-2.1-JP", use: "reference-only", status: "in-hand",
    notes: "Local validation of attachments and fibre directions only; meshes never committed (DESIGN.md §9.1 rule 4).",
  },
  "z-anatomy": {
    citation: "Z-Anatomy: an open-source 3D atlas of human anatomy (Blender), derived in part from BodyParts3D.",
    url: "https://www.z-anatomy.com/", licence: "CC-BY-SA-4.0 (some parts NC)", use: "reference-only", status: "in-hand",
    notes: "Local validation only; meshes never committed.",
  },
  "visible-human": {
    citation: "U.S. National Library of Medicine. The Visible Human Project.",
    url: "https://www.nlm.nih.gov/research/visible/visible_human.html", licence: "NLM licence agreement", use: "reference-only", status: "to-verify",
    notes: "Cross-section references; agreement to check before any download.",
  },
  "vh-lower-limb-du": {
    citation: "Andreassen TE, Hume DR, Hamilton LD, Walker KE, Higinbotham SE, Shelburne KB. Three-dimensional lower extremity musculoskeletal geometry of the Visible Human Female and Male. Sci Data 2023 (online 2022). University of Denver Center for Orthopaedic Biomechanics; segmentations and STL models of the NLM Visible Human cryosections.",
    url: "https://doi.org/10.56902/COB.vh.2022.2", doi: "10.56902/COB.vh.2022.2", licence: "CC-BY-4.0", use: "reference-only", status: "in-hand", retrieved: "2026-12-15",
    notes: "Article doi 10.1038/s41597-022-01905-2; the archive's README names the full dataset as 10.56902/COB.vh.2022.0. The male 'Final 3D STL Models' zip (smooth STLs, millimetres) was used on one machine to place the femur shaft (F27); the files are not in the repository or the package, and only derived scalars (section centroids as fractions of the hip-to-knee length) were taken, cited as basis 'derived' in code comments. Attribution is required if a value from it ever ships.",
  },
  "complete-anatomy": {
    citation: "Elsevier / 3D4Medical. Complete Anatomy.", url: "https://3d4medical.com/", licence: "proprietary", use: "view-only", status: "in-hand",
    notes: "Looked at by a person for visual comparison; nothing enters the repo.",
  },
  "visible-body": {
    citation: "Visible Body. Human Anatomy Atlas.", url: "https://www.visiblebody.com/", licence: "proprietary", use: "view-only", status: "in-hand",
    notes: "Looked at by a person for visual comparison; nothing enters the repo.",
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

/** The registry as a plain lookup (for code that takes ids as strings). */
export const REGISTRY: Readonly<Record<string, Source>> = SOURCES;

/**
 * What's wrong with a list of citations, against the registry rules (DESIGN.md §9.1):
 * at least one citation; every source registered; nothing taken from a view-only source;
 * reference-only sources never the basis of a shipped value; `measured` only from a
 * source we hold; project-authored values only as estimates.
 */
export function citeProblems(cites: readonly Cite[] | undefined, what: string): string[] {
  if (!cites || cites.length === 0) return [`${what}: no citation`];
  const out: string[] = [];
  for (const c of cites) {
    const s = REGISTRY[c.src];
    if (!s) { out.push(`${what}: unknown source "${c.src}"`); continue; }
    if (s.use === "view-only") out.push(`${what}: cites view-only source "${c.src}"`);
    if (s.use === "reference-only") out.push(`${what}: ships a value from reference-only source "${c.src}"`);
    if (c.basis === "measured" && s.status === "to-verify") out.push(`${what}: "measured" from unverified source "${c.src}"`);
    if (c.src === "authored" && c.basis !== "estimated") out.push(`${what}: project-authored value must be "estimated"`);
    if (c.basis === "estimated" && c.src === "authored" && !c.note) out.push(`${what}: authored estimate without a note on how it was chosen`);
  }
  return out;
}

/** What's wrong with the registry itself: shipped assets pinned with a checksum, licences and citations present. */
export function registryProblems(): string[] {
  const out: string[] = [];
  for (const [id, s] of Object.entries(REGISTRY)) {
    if (!s.citation || !s.url || !s.licence) out.push(`${id}: missing citation, url or licence`);
    if (s.use === "ship-asset" && (s.status !== "verified" || !s.pinned?.sha256)) out.push(`${id}: ship-asset must be verified and pinned with a checksum`);
    if (s.use === "ship-asset" && /proprietary|NC|SA|to verify/.test(s.licence)) out.push(`${id}: licence "${s.licence}" can't ship as an asset`);
  }
  return out;
}

/** The release-blocked sources a list of citations uses, by id (sorted). A release ships only when this is empty for every value it ships. */
export function releaseBlockers(cites: Iterable<Cite>): string[] {
  const ids = new Set<string>();
  for (const c of cites) if (REGISTRY[c.src]?.blocked) ids.add(c.src);
  return [...ids].sort();
}

/** Counts of citations by basis, for the coverage report: how much is still estimated. */
export function coverage(cites: Iterable<Cite>): Record<Cite["basis"], number> {
  const n = { measured: 0, derived: 0, estimated: 0 };
  for (const c of cites) n[c.basis]++;
  return n;
}
