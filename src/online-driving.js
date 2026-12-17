// Generated from the shared driving sections in room.server.js.
import { eventSpeed, forkLimits, islandAvoid, RACE_RULES, ROAD_BANKS, roadRoll, roadHalf, sidePush, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, WORLD_RAMPS, activeAt, RAMP_SAMPLES, COURSE_ZONES, LAUNCH_RUN, runUp, flights, flightHeight, leapSpeed, leapAngle, flightSteer, courseMotion, coinLayout, coinLane, nearbyCoinIds, scatterCoins, expireDrops, claimDrops, coinSpeedFactor, physicsSubsteps, rocketStart, botKit, garageStats, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount } from './race-rules.js';

const COURSE = {"length":2116.341041,"road":"YTBdteDYcSdud9Ybwdud2YbTdudxYa6duduYajdtdtYaOdtduYZ6dsdvYZndsdwYZUdsdxYZAdsdzYYsdsd0YYXdsd1YYAdud2YXmdxd1YXKd3d0YWqd/dyYnseGdwYoIeKduYkOeKduYgeeFdwYc0d+d0YZLd2d8YVhdxeIYRxdueWYN2dsenYJtdse6YFQdsfPYAZdsfkX7Adsf0X0/dsf5XuLdsfzXmYdsfjYZ9dtfOYeKdtfCYSndtfIYGsdsfhX57dsgQXrydshQXbtdsiZXJDdsjkWzKdskrWZjdsloV8YdsmSVdCdsmoV+4dsmuWXPdsmmWgtdsmYWmWdsmMWoudsmFWoDdsmHWkUdsmQWdNdsmeWSLdsmtWCTdsm2Vk2dsm2VxKdsmrWNtdsmUWjSdslwWzgdslGW/pdskaXIodsjzXPEdsjUXTXdsjAXVpdsi2XV5dsi0XRXdsi2XJOdsi5XOVdsi6XRJdsi7XSFdsi9XRXdsjDXPCdsjPXLBdsjiXFHdsj8W89dskWWx9dsksWjXdsk5WlWdsk5W50dskvW/2dskjXB7dskbXAtdskgW8UdskyW0cdslOWoVdslvWWmdsmPV9GdsmoVYmdsm2R2VdsmwSpldvmLU9geDlIWjDexjqXt8f6h6YxRhdgQZ/SjQe/bxsk0eIexGl9dsi4ymqdkjl0mudkeb1mKdmblVlIdwaFfjreOZJwh9fGYa4gVgYXq8e8iAWqydvjvU9Qc8lLRbLcbmMK9rYJmuL+XZWmmSAMcll1VU/dakoXDVepjBYLOgQhPZKfiBfvaWPjxeqcK3lNd/fXPmOduixRmxdsfxnmtdsdJwmEdtbPfk/d1Z+pjgeOZFWhyfAYW7gMgNXq6e8htW6aeAjCV+jdOjoUwzcUi8Vghajf9XHSX9bBXOBVzW0XTSU1U/XXVUoUpXaTUoUoXcSUoUoXdXUoUoXdgUoUoXcrUoUoXaxUoUoXlvUoUoXroUoUoXlcUoUoXeeUoUoXWeUoUoXNLUoUoXCTUoUoW1kUoUoWmsUoUoWVmUoUoWDEUoUoWNUUoUoWfbUoUoWuQUoUoW6OUoUoXDzUyU4XLXVrWQXROXyZiXVkaadsXYicPgwXaKdFiYXFjdfjXWfcdpjzWyFdsjuXEbdsjPXV4dsidXmQdtheX1mdwgdYEHd1fjYSDd7e3YfueAedYtaeDeUYp1eAeYX8hd7ekYBjd2euYGadwewYLFdteqYPodueeYUEdxeOYYbd3eBYcueBd3Yg/eOdxYlRecduYpkepdsYwSewdsYxiewdsYq9enduYkteadyYereLd5YYud9eGYSwd0eYYMpdvevYGRdtfGX/gdtfWX4OdxfbXwQd2fTXzRd7fBY6Ld/ewYnOd/euYWwd7fAYG0d3fvX1odyg4XhPduiPXG2dsjpWiAdsk8VrKdsl6UWDdsmjTgydsm6VAvdsnDVXVdpnEVL+dgnEUW4dXnESJ/dOnEMTDbznENYPc2nESsjdQnEUyKdZnEVohdinEV4KdqnDVU0dsm1R3fdumOUofd+lMWdAenjwXssfqiAYtHhIgWZtIiwfFa5ckHeOcd4k9dzao7lTdsZkilPdsZtulKdsZ6QlSdsaLFlpdsahrmHdsa/8mkdsbn/m2dsckBm2dscPvmedsbUGlrdtaaMkcdxZnji5d3Y8PhWd9YWegIeDX0RfYeGYlDfHeCZGYfLd8Y9NfQd2Y0yfMdwYtGe+dtYmIepdwYf0eSd1YaHeBd8YU+d2eCYQVdweHYMKdueI","boxes":"\"yC$Fc&02(]4*n)-/Y/1p1_~3RN5t87t7","pads":",Zz8G,ko>k,|dE16&!:!6&!CW6Gj>k&=b:5&NW9p","map":"palm-cove","ramps":true,"padLength":7.41};

// BEGIN ADVENTURE COURSES
const ADVENTURE_COURSES = {"sky-harbor":{"map":"sky-harbor","length":2531.241442,"road":"OjP?PsQqTzXBZ8_zVIQ)?|8G:T9\\B#P;QiW2VqUZU!T8ShSfSKT=VoX=_^d&d)eZ\\PUaO_O;[;[b^zFo@l878v:K;]BkO[R*U6Y$[t\\6]k\\pZWXKUrT>S{ReR-Q{Q_QGQ?Q;Q5Q6Q8Q:QEQVQ]QaQrQvR#R+RRRXSb]t_lgmhqgchLhPf/bJV.PHP0O>OJOcOgO|P*P-P/P/OqOeOSIwAD5|4F403_3@69<]A4LSNdO-P(P+P.P1P5P8P9P>PVQ,QGT>]k`nkKn)lxolongVfXW_P[O*K|H'C|B?<V:\";/:i@uGeJ*QtU/U:V8ToR@QFKr={;S28.8/O-]*_7A<gI)V#Yo\\gau`a^CYnMdF)A09o9B9~9IA\"B@CbBZ?I>{;f;8<f<r>7>{?6?+ABI2M^aGeYehfVg5c@b$U|Q#PVN|NcN:MyLfJTJ5GvH:HrIDJ]KUKjLYM.M>MZN!NJNVO+O^OrP:PgQKQXTqblcFg2fke~fHiDZ(W(PJPCP.O|","width":13.2,"boxes":"!}v#cM'`I+2=,tR/B*17n44S5zk7-38>z9Xj=&Z","pads":"#?,:S#?,C%({ZD+,Nn;Y7L09M7_\"A}","padLength":7.59,"fork":[128,[0.1295,0.227,"?6Ic7.Lq8kL16-M<HnFPLHEIFYG4XMB7)7SXZdAb?7Ib]YA%PzD0ROCgSPCNN=DuXeB1]\"A1]y@|tu<TtA<]u|<CjC>G`i@B`p@@WMBNVMBeWqBET=C;SECQS.CWSGCQR8CmQ\\C}PMD<RDCjPsD2O6D\\MjE%N^DkL_ECJ-F+IkF4EqGJB}HF"],null]},"coral-reef":{"map":"coral-reef","length":2438.114601,"road":"NQO.OFOkQJSXTYWtZHZl\\P[CYaX{W7UBTcS$O|MFKnH&E6D[B$@\\AWAXD'H+I0LlPSR:SIVag0g`jlm7kQlwkjf-a<UvIQFTD8?g<y=S=UBnF#G~KnMmN,O9O[OaOiOpP\"P'P<PfQAQmRdTBTaVaYx\\0^Tbzdpe!fIdFa_`N\\\"VSUIOWJxIKG\\F\\H7H[K(PATnY(b9dte0f0_]X-QSCN<m;m8T;F?)AZGSK8KmNWPjR3S`VMXSXmX<TsR$NpHWDlCpAZC^ECG5JTLxMUOnQuRdT%UPV^W$X6XSX7X'V_U!TLRWQ;P~P?P\"P&P%P4P\\PoQ:Q{RORkSPT<TUU9V4VjW2WrX`XgY:XlXTXLWqVjVPUHT2SXS'R@QsQmQLQ5Q-Q'PkPcPbPZP[P_PaPkPuPvQ$Q1Q:QEQ\\R\"R+RbRgRdRiRGQkQ\\PrPAP7O}OuOyOzP'PUQ3QrV%]+`9fsesbP^bJ!C1?:?2E6FyJQM6M}NM","width":13.2,"boxes":"!y3$Mm&i*)'`*Ds/|+1gG3/a4U{5hk91,;LF","pads":"%!*9M%!*D+2\\GC%2vA;Y4<#>k4|r>k9K&:S9K&C%","padLength":7.31,"fork":[128,null,[0.371,0.477,"N[AuMmAbNsA{NEApO~B8PhBKW!D0V+CvdCHO`pG8c|HBbAGi^BFIZtE?\\MEnTnCTW}DKO*B#GK@2H/@A46<B;T=b55<R0T;d8k=1;I=`:a=R?Y>OC\"?4C0?7CU??Gh@8Id@cG?@/JZ@wMPA[K;A(M(AQOXB/NNArOcB1QqBfQ!BQSnC:UCCb"]]},"kyoto-bloom":{"map":"kyoto-bloom","length":2492.935754,"road":"ODOTOUOWO[OcOfOrP!P$P/P1P2P3P4P?PEPMQrT[VJ^<dde/fWek`D]AQRI)Gf?S:c<);:@VH\\IsQwWw[._Ke>eYenfHbg_\\]/YMVrVFSuQXP3NSL%J4IfH!G;GCG6GgH`HxJ7L,LxNGP4Q6QaRZS!S2SZT9TqU0V(VxW.WtX\\XxY6YVYgYsZb[-[\"[-[J[6[0ZuYwY%XGVjTxT[RhQ6PcO}O;N|NuN\\N/MfM9L\"JWJ,HBFaD_A68e7~6o2G4Z6(5t9/CWG.P?Q4QEQ~R9R<RARARIRTRrSBT#TGUdWGWmY[\\-]c_Bb5bVbDb&_K^/]>\\N[<[2Z|Z=YrYMY1Y{Z-[W\\V\\.\\7ZRX4WgUeSjS7R=QOQ$PsPQPCP<P4OoNXN1KbG6EQA5:/:J9$9F=G>^B(FLI2J~NfQKQuSmTlTzU7U,S&RONNIOGIDoBRCKCYERIAKdNKRdU8UtX5Ye[s^qgEeUe~fcfLdydn\\?V`TxRBQ.PlP'OZOTOP","width":13.2,"boxes":"\"*I$:]&Jq([&*k:,M'/,B1<V3675\\}7m3:\"&</Z","pads":"#xn9M#xnD+)lKC%*xR;Y1j}>k45&9M9nmC%","padLength":7.48},"dutch-windmills":{"map":"dutch-windmills","length":2539.072024,"road":"NaO,O.O4O;O=O@OBOBOCOAOEOFOHOHOIOJOJOIOTOXOrP6PFP^Q%Q`QrRiV'WVYv[TZ6Z!WkUkTdS=R^TWU#Xj^`_=aJ\\SQ(NtC\":z=v>%G&P3SC`+gSerfWg*fUf&g*cp_`^^\\0YYX=VTSvQOPpN0J]HxFLD5DxE$FKHPIVJhL#LdLpMLM{N:NTODOrOxP3P7P6P7P4P4P3P4P/P-P+P(P&P%P%P\"P#P$P\"P\"P\"P\"P\"P!O~O|OsOnObOROJODO2N~NiNMLVHbG\"?=:M;/:\"?bEqGKKrMSMoNMNgO!O'O-O&N{NsN^N1N)MMLZKiJzHxFwFWDrC7CmC{D<CKC/@e=k>!=+?GCgDgH#J]L)M(NWN|O'OCOJONOQOUOWOYO[O]O]O]O]OZOYOWOQOKOIOEO6O)NtN@M?L|KQK0K4K2KML6LKMgP+RTV-Z5^W_yf~f8e]fIf]e|ecf!]-Y4VBSDPQOwMyLkKkK1I]HcHaH=IXK&KmLxMTMdN/NQN`Nk","width":13.2,"boxes":"\",A$9W'0F(h>,9q-UF/F;2Vg3n85l\\8Y~:Jr<^q","pads":"$\"[;Y(xQD+)(#;Y,Lh:S2um>k9yXD+:&F;Y","padLength":7.62},"giza-sands":{"map":"giza-sands","length":2452.359441,"road":"OpOpOoOpOpOpOpOnOhOdO\\OQOIOJQy=q<b6y778k8B6zAzD^Zn]p^T`L_h[q[7W2SYROP{OjOZOSOQOWOYO\\O_OaOaObOdOdOeOeOgOfOgOhOhOiOiOjOjOkOjOkOkOkOjOkOjOiOjOiOiOhOgOgOcObO]OFN}N`MDJrJ=FiBHA7>Q<k@JA'E?GdH&I$HmGxGWF4EMETEDF7G/GUHfIoJHL0MoNpOWPbQ'Q,Q:Q6Q5Q5Q=Q\\QcR+R|SGSuT[UBUOV+UXT[S_PPLPKCF@AO@@=*;q='<nA\\DuEzH8JmLtMvQ'UTW%[^aJc$e/e>a$_~\\>Z;ZjZ}\\)[Z[@Z(WXV=U-SORSRDQZPxPMO~O#N#MlLVJ#H$EB@$>u>A@)EqGQJPK1H0GEB}BMC:D\"G>IKJGL@M8MJM}NCN^NnO:OmO|PRP}Q;QNQ}R\\RjSOT\\UTVE[4KwIo9.8[9<7s7(<`=kQ1O=O@OSOeOjOmOnOnOoOoOoOoOo","width":13.2,"boxes":"\">x&ns(zK*2T+Iz,{J3Kw5>d7!q9>F;Zx","pads":"\"-|A})vL9M)vLD+'Ls:S3s%C%:3s>k","padLength":7.36,"fork":[125.5,null,[0.468,0.659,"SQDSS@DOS-DKR~DHRhDCRnDDRVD?RnDDRND=S%DIReDBS2DLS$DIS;DNS8DMSHDQS`DVSQDSStD[SRDSSDDPSADOQuD1RUD?O^C`PQCrLiC&LtC(I(B=GkB%DNAFAP@p?^@P;-?d;;?f8??79e?M8<?7<7?v@\"@WAd@tDnALEqA_HVB3I&B<KSBlKIBjN8CCMLC4Q&C}OsCdT@DeS>DNXqElXEEa_(GE_UGQfhIUg3IaiYJHg'I]aTH&_oGX\\jFk\\JFb[OFL"],null,[0.07,0.15,"L|B0MKB9L/A~KuAyN#BDNHBLMaB>L5B!N'BEN(BEM)B2H{ABIPALP^BxR(C79=>UQtC3]zF%70>4Ai@\"A0?v2V=P6/>'7)>56`>.84>E:v>oA%?tB%@'?~?bJDA]KOArFJ@sP`ByRvCHP4BoWYDO\\<E\\]qF\"gFH[m2JEq\"K]q&K^kiIyh5Hr"]]},"rio-carnival":{"map":"rio-carnival","length":2683.110206,"road":"OdOkOvP%PzRVS8V(Z.[W_xaq_h_J\\/VwTrP`IuEjC\\>F<v>*?4DNGyIMM&O8ObPuQMQ_QkQtQsQhQRPsP-OhNcN?NANANSN]NcNnNuNvNxNhNNNAMnM'LpL,JsIJHQF(CgC:@z?x@|A%C<ETF3HbJKK?L$LxMYMiNIOFP-PbQpR`RoSVTEUOVIW\\YGYWZgYBWrVaTOSES7R\\R8Q=P]MhIoI/D`C2B\"@T<9:6:!8|:d??B'I+MPN<R&UCV~X]ZqZ:Z/YJWwW-VHU3SxSbRCPrP0OENON(M}MQM0LvL^L&L$L(LNOXTQYoddeFe`fHfW^hXiN)I*H6D!@v@b?QADAwAT<B8|:*9L9':I<qHXM]MvNaNxO\"O%O(O)O*O+O/O1O1O5OAOTOcP7PrPyQ?Q\\QkQ{R;RFRCR%PTOWNULwL.L#K^MyPIS8VcVEVAT>OfMFJ>FUFEF<GpJ~LEN:PMQHQbR'QkQYQCQ'PtPoPZP4OjO;MfKUJz=S9p:)7j8u:_:UA!NXNlPGPqPwP~P}PkP^PHP%OuOm","width":13.2,"boxes":"\"+2&Q'([K*r`,p4.Bx2@q3kr5\\T9[u;dq>Ah","pads":"\"ya:S(J?C%*aT9M*V-C%3Zf>k;?gD+;?g9M","padLength":6.71,"fork":[128,null,[0.077,0.136,"GvBPJ)C%JLC.H:BXE3AqCrATE=AsF1B)FDB-@e@oC'ABFTB1GpBOF|B;>T@BESAxG^BJHeBc>b@EC!AADvAjE,Ao@#@`@}@tA(@vAI@~D,AYBKA5D$AWHuBgIoB}JuC8MBCtPjDnQ2DyS$EMU'F'VkFXX#F|YEGGZcGo\\)H<\\UHL](H\\]tHv"],null,[0.887,0.961,"Y\"KtXaKiX7KZW8K9VJJ}U5JVS[J$RtIlP)HvOlHnL}G|ITF}L'GbE~F!EVEuIZF~=hCx=!Cg>ZD-?hDH?0D:==Cn<7CV=(Ci=vC{>&D!<jCb;lCM=+Cj=@Co=oCz<CCY<nCd>xD5?3D;9jC!?5D;H}Fn@`D]I7FuX:K[TNJ?WFK>X5KYX:K["]]},"iceland-lights":{"map":"iceland-lights","length":5022.064447,"road":"OyOuOrOkO`OVOIOAO;O6O.NxN]N9MfM[MpM}N+N=NONZN_NqOQQ5TXY}`}bo`v]GZaYBYEZ1[4[y\\&[b[$ZNZ>ZY[m\\w]@\\TZmXmW?VdVfW!WAWPVnUKSeR/Q,PSP,ORNXMEL4K3IhH,EzB}@;?iB+EaHwKTM~PcT&X/^Qb^dBcc`<[RWtV?V*V^WnYd[v][\\DUvL}D)=}:t<)@JEGHMI]IzIlHVF8Br=A9Z8h8[8i9?;:@%E2HrKELdM}NpOpPzR-S:THUVVdX$Y=Z4ZJZTX>VtU0S7Q5O7MRL1K'J!HBE:?Z8,968r9S=zDiI6KYLlMLMmM}N\"MwMkM\\MBM\"LVKzK+J.I4HWHIHjI;I}K!KqLRM/MdN2NTNhNqNuNtNtNpNtNyO#O.O>OQOcOrO{P!P!P!O~O~O}OyOxOqOdOINzN3M4L!J[I$GCDUCsC[D4EDFtHeJZLHN(OKPOQ1Q\\R1RGRmS3SSSdScSDRUQ;O[MoL)J<H)G+F7F.FiGuI8JLK`L_M;MPM:LMJ}IRGNE9CACgIJSl]9d\"egcz]+U*PVOZOdO~P8PFPIPFP@P9P4P0P.P/P3P:PDPRPeP|Q?QqReT/V7X`[s_@`[_p^O]_]q]f\\*Y-UySFQgPrPJP0OaNVL<I%ExD@EY?|9C7P6u6=6d94>]DcEPDGDWF8HVJsM'O/PfQmR.R*Q{QmQ[QFQ4Q$PpPYP9OqOTO?O6O/O$NtN`NIN*MTLhKiJaINH/GXHjJ7L(MeNkO;ONOVO\\OeOmOtOu","width":13.2,"boxes":"\"S9%Qf(01+\\(.Os1kg4lv7@^:LO=xF?gCCuDFI,I\\}L~3NgmRK)UYYXEE","pads":"%/\":S%/\"C%,xz9M.rYC%1~K:S5,<C%5A_;Y9U\"9M<6,:S=hCC%R+#;YR;&A}V3bD+VSg9M","padLength":7.53},"venice-tide":{"map":"venice-tide","length":2463.181594,"road":"O^OcOdOdOdO\\OZOKO%NsNFMqM-LkK/H#G1CBBpF_HlM]OAOOOzOyOxOyO|P4P8P]Q\"Q5QFQ}RKRVS5TiV\"WLYAZu[;]N`GaCc[deaLa\"]8Y;W>ThQzPIP!N`N.N)MyMxN'N*N?NMNSN]NkO!O)O;O=O=O>O8O5O4O4OnPBQLT8UjVeX,XsX]W|WQW^W[Y'\\1\\v`7bF`w`t]ZYjXvV/SDQ4O`M8LFL:KcKKKBK7K!JqJuK-KcKwL/LQLGLGLZK{KXK4JWIrIgI&HzI7IGJ9K<KRL`M=MRMrNDN_NgO&O8O>OGOLOOOOOQOSOROTOSOCO?N{N2MnM&K]IXH^DK?D>L:=:`>M?VCID3C|C!C?C^C\\DWExF0FpFzFUFBE=DAD8C@DjG:H[LmNjO'P2PIPIPLPJPQPTPcP|Q(Q4Q;Q=Q=QIQ.Q(Q!PxPuPuPtQ4QaR-Qc^Ba)gRf4exgQg|_C]ZK{M[MPM0M#MEMNN$N\\NnO8OTOYO_","width":13.2,"boxes":"\"2D$Q1&}()(w0,W2GK4hs9u#;e|","pads":"#A,C%)6#9M)@PA}2&bC%521>k:h99M","padLength":7.39,"fork":[128,[0.335,0.4175,"KRB5L:B2O.B1O{BAO{B4RmB@SbBeStBXU|BoV\\C=W%C2XPCKY]CsY6D$Y)CqYdC[Z-CtZ,CcZECSZiCY[#C[[$C\\ZoCC[^D0\\^Dc[$C}\\'EE^CFA\\TD|]$F<_hG!^}Eb^GE|`!F1`pE2^cDO]PD3_7Cl[{B~XTB_ZPBaW1B7SYB0UYB4StB+"],[0.4465,0.531,"TIC/T2C3T!C8S)CDR?CXQKCgP8C|OGD9N4DCLwDVL4DmK!DhIsDmHrDtHYDkGzDGF<D$FVC}F*C;DdBqDnBlDYB8DDB3DGB4DhB\"EVB5F'BUFmBuGVC6HHCLIGCaJWCjL!D@L?D[L^D:NBDWNTDVO)D*PID+PTCvQNCUR)CKQoC;RJC.RKC-"]]},"mexico-fiesta":{"map":"mexico-fiesta","length":1687.987347,"road":"O!O9ODOHOFO[OTO{OvPMPXQ2Q[R/RzS)T{T\\XVWH].\\8ayaWgUdBeQbRb``Ta!_$_c\\q]\"[6[-Z;ZjZU]1]Abhc'f&eBetd.aI]mW{VNT?RjR<PvQ%O|P1OVOXO<O*NuN6N(LYLZJCJgHXH~G/GCGdDTAT;b5F7B5|57585$6T5>9b9AErHm\\6_Zm:mKohn>ogkbl]_kYrF?<:6D4j3g4M4W6f4M>kJ2N:SfT`UyTHU#QOR,NYNiL\\M'L:N2M~R~RE[[YZd8b-iRf7g&a]^uV|SAM)KKJuI~P1O\\XsYjbAbJg5eGgKd=ef_Ya4Z!Z\\VkVJTJS>R1PdP8N{N{N<NBN[O/PQT*Xo_;fmfuhXk4lri6iOhHf\"ap\\cU3TDRSQ>Q7O*OiLgM+AJA>6d8k4Y5/0%50325q4K8U;4NuS~k,badi\\[\\/TsU\\PtQiOJOhO/O5","width":13.2,"boxes":"\"=+$4a&Q|(SH*b@,m_.n50o_2q+","pads":"\"{{9M\"{{D+&utC%,?s:S-of>k2+}D+","padLength":6.75},"paris-glow":{"map":"paris-glow","length":2530.976001,"road":"OhOiOiOhOcO]O[OROIOGOAOAOFOFOTPNP|R,V[\\>`PgAeCd0`}UHS`QYP7P'P#OyO{O}P!P&P-P.P.P/P/P0P2P1P0P.P)P!OxO_O;O3NaNVNSNMNSNONPNMNNN`NkOyQ[R/T'UGUaVBVZVmVyVpUGU;TvTfU\"U)UoWeXGZB[n[}\\@\\.ZDYaX*UBSWRKQ!PUPQPFPJPKPMPNOzO`NYLAJbIJF6CbCTBaE8H>JpOvR1RSS{UbW'XS[8\\/\\=\\<YrX5V;T.S=S(RBR!QtQeQ=PZPHOVNkNRN'MdM0L}LVMKN+O2QeS\\TOV:V_VMV@U\"SgS0Q;N}N:L:JRJ)IbIUIyJ,JUK~MZNYQHSaS{U0U7U0U/UATkTdT9T:T@TATiUsV*WJY7ZF[_^;a)aLc+bia_a@aA_d_M]#YCWVUIQzO_O+MZMFMIMGMTMQMPM\\M+LNL.G$>r;}8Y9N:)8N>hIxL%Q-Q\\QvRBR~SQS`SySTS?R|RNQqQ]P}POPCP$OpOlOj","width":13.2,"boxes":"\",\"$?@(e}+(i-.\\/C=0],2B`3g95zX8/v:,B<VU","pads":"#\\d>k)SDD+*CL:S2P.9M2P.D+32hA};_g>k","padLength":7.59},"kenya-safari":{"map":"kenya-safari","length":5007.518841,"road":"OmOlOrP1Q$R^UUZD_]csafV;Hp@c?ZDgH;K'M(NGO(OBOKOPOSOUOWOYO\\O`OcOgOiOkOlOkOlOlOlOkOlOlOnOtP\"P5PLPmQBR?TNXa]ucFeqf#_pXPTZRiQrQ;PZOAM,IhF6D*E~P0_BdP]sLq?*BiQp_GbN[]Q[J~H.H:JEL0MwOPQ\"RhU:Xl\\g_I_6\\MXWTHP<M*J!FMB&=%9{9K<1ADFJI{L:MON\"N+MpM@LZKpK/JnK$L,N4QvVW[%^)_T^CZ_V(R7OjNUN6NJO!OuPlQOQ{R5RBRFRCR<R3R+R&R%R'R;R.R*R\"QxQqQjQeQcQbQfQkQzRTTkY!_DdGesdm`hX^NcFQA)>x@>CbHXLENdP*PoQ5QKQ\\QqR*RDR\\RtSHSfT=U.V*V}WZWqWiWGVlV)UIT{U7U#UEUbUgUGTiS{S0RHQOP;NZLMIeH9G<G9G}I'J.JpJ<GABJ<09/8@8]>PI)LtK=GMEeJKU|`YeFf^fuf|ad[tYnWzV!T)QiM~Fd=m9v8x8O8S<<C~G{I2I<I?I~KxOQTKY6[RZ>UlOGJcHUHhJ+KTL_MSN9N|OcPWQLR:S/T0UGW*YP]5cWfPfXfPfQa*Z:V2T(RfQzQHQ$PfPPPAP8P2P-P,P'P$P!O~O}O{OzOzOxOwOwOvOuOvOuOtOtOsOtOrOsOrOsOrOrOrOrOuOvOyO{O~P!P#P%P&P(P+P+P,P0P1P3P6P;P@PCPGPMPSP[PfPxQ*QHQfR/RiScUUWMX&W(TgR6PVOuOl","width":13.2,"boxes":"\"]O%XP'|7+3t,c&.IS14V:P5=]s@f4C;xDk*F>xGkJI<ZL:;MiKQKdXN;","pads":"%(UC%%HR:S)%L>k,pD9M0G~C%:p2:S<c}A}@{Q:SE__D+I,[C%ILX:SLWW>k","padLength":7.51,"fork":[128,null,[0.306,0.362,"PQ<uPN<tP[<wOo<gOH<_MM<8L1;}P0<mh{CJl]Db_z@c[P?PTB=hSZ=XQb=/Mv<@OT<aN5<FJa;aMN<8M.<1Jn;cL-;|MM<8L_<(K|;yMy<AN(<DMd<=NL<KO-<YOJ<_O[<cP.<mPb<xQ@='Q^=.R-=8S+=MT3=dT1=dU`>&WH>NWc>TYt?)[;?K\\$?]]w@/"]]},"alpine-rail":{"map":"alpine-rail","length":2433.129124,"road":"N7NqP?Qqb;dGfng&fVe|h\\Y'R7OYO\\RBSsVvZ!Z\"Z?Y^WiW/U_T3SaSBS(RrR^R5P{P%OKNCNLNQNdO\"O(O0O4O.O+O!NmNbNXNFN.N(M`M4LrLUKiIuICCG9V9S7-62717F777+>AC,J(JIJYKJK_KDK6J0HIH*F\"D`E%DuFzJ&JaN0Q&QqS1TGUCU`V~Y!Y{[c]u^(^B]k[AZ0X_T:OOMjF}@J?L;e=LAxC.GfJNK\"L>LuLlLoL5JqIxH#D0AZ@\"=T?XA#CYGzJAK\\MuNqN|OGO;NqN`MsLvL_KpK)JnJWJFJZJ_JrJyJfJYJ!J:J=JMK3KgL7M-MnMxNWO*O1OIO\"KiK$D&=K<e9V:6>R?4BiCpCyCxD7EAEUFpFcDWAv7q:29m9)9C>DC6]XcWfHfZfRd[dYXlU9T:T-TcU,UhVZW=WTX0^L`bf&fZe^erhC]hUpJv?G>N=U?=D&EFGcIWJdK/L%LnM-McN=NPN[","width":13.2,"boxes":"\"1\"$;#')%(ln*@N,Kk-l\\/H%5/f6r58y^;HZ","pads":"#A#;Y'ihC%)m=>k-$/9M-$/C%","padLength":7.3,"fork":[128,[0.531,0.609,"9`F\"9tEy6}F|;BEK>eDA<[E#BcC-FxAyDWBXI5A?Ly@CK`@aMi@0PE?SQ`?6Q>?>S3>tTf>STi>SUO>DV2>6V^>,VX>-VK>0V0>6V'>8U;>HT2>_SD>pRo>{Q9??OQ?fON?gMk@/Ke@`K7@kJ\"A+H+AZG1ArFYB#E4BHDYBXD`BVD:BaD)Bf"],[0.609,0.726,"L]BKLdBMLVBJL\\BKLhBNLYBKLcBMLXBJLGBFL9BBKzB;K@B,K0B)JDAtIbAeISAaI2AYHkAPHhAPH2ACHdAOHNAJI(AWITAaIeAfJgA}J`A{KrB9KsB9LkBOM2BXMeBeNIBvN\\B{O7C,OWC5NvC$P5CEMNB_N,BoK!B%E;@aGkA:@G?[@)?T?#?@:l>M:e>L"]]},"guilin-river":{"map":"guilin-river","length":2601.828447,"road":"OyOtOvOxP-PUPeQHR{U5[meseng?h(g9fjhBgO[BTzSLR]RLQqQKQ7Q(PqPkPkPhPoP{Q#QDQQQTQiR2RcS(TgYHZ@azf$e=fEf|`k_iX8RiQiP,ODO3O/O(O-O2O5O>OKOOOaO|P*P>P]PmPsQ$Q:QGQ]R5S)SITvW4X(Z8\\m]C^\"]^[lZ[WBTxSkR~QtQ&PgOmMbK>IhE'@[@-<q=hAYCpJ)N<NyRFT'T(TKSKPtPFM.HuFcCs?g:|9i8o9E:x;<@KDYEYI3K:KmLoM[N0NCO!P[QwSrXp]k_}ewf6dCc;[>SpQ=IMD*By?i=;>e>_A/CmDeFiI,JIK1LUM?MKMsMwMaMWM*KiKSJhI\\I)HZGuG%FiEMBQ@.=f9@9Z9w9M=SA?D+G3GZGYG4EVD?C6>79o9=6)5,6,4g2O8T93=tI3JdM6O.PdQ$RnTOT|UmV(TET!PhIUFJA<;==9=ADQQ~V]_1eWdZdn`gC=?]6[245_5646;ZBJLnP*OJOOOTO^OcOjOtOuOv","width":13.2,"boxes":"!f4\"m6#{1&[`(z@..s0|X2e;5]=8lq;Gm=4^","pads":"#S%:S#S%C%2\"qD+2\"q;Y59?C%:vh9M:vhD+","padLength":6.5,"fork":[128,[0.282,0.441,"O>B4OGB2OOB0OuB&OkB(PNAvP<AzQ!AiQIA_QIA_RxA<R<AKShA)To@oT?@{Vv@AVt@BWp@-Z2?ZYj?c[W?>\\~?!]3>{]d>q_>>R]u>n`I>=\\;?0[]?=Z9?YXY?{X.@'V5@QV/@RT^@sTa@rS@A3SQA/QxATR)APPTAtOWB-O7B6KuC+MTB_I$CvI7CqFXD[CIEXB|Ee>aG.?BFv:sHNA1F>>VG1G+DMG^D>L;C!N1BPOzB$Q\"AiQlAWQNA^QzASPbAqOQB/"],[0.282,0.441,"R5A0RAA3RKA6RuA@RvAASgAUS^ASU$AuTsAqV{BHVjBCYZC0Y5C%\\AC{\\\"Cr^&DN]8D7^HDX\\LC~\\UD#ZjCOZ5C@XnByU%AuV'B1RyAAShAUQiA&QdA$P}@qPO@eP:@`OW@POV@PN'@.N\\@;KV?ULe?nH2>lHw>{Dt>*Bb=^B4=T=-<V?\\=%>5<i<A<H?)<y@\"=,?\"<xDA=}E^>9F)>BLC?fJ>?:M}@,P'@\\P$@[SJANRPA7TlAoT{AsU8AzUzB.T}AtS{AZ"],null,[0.456,0.537,"MyBqQGBiMUBjI,C9KRC>FAC]C:E/E=Dw>hE~;?Hz?MIg>-J%<BKm>iM!>.Lw<KN`?(O[?AN/=EO2?lOeA3Km@*KI@CK]AdGTCRGiA9G/BeD5G>EED$DGF7B}JUD8HPCMJ{C!MOCjM+C>O:C1PTCNQ-C1R|C)SNC1TQB{V*BwUaBzW=BrXdBt"]]},"outback-rush":{"map":"outback-rush","length":2428.547893,"road":"NqO3O7O=OPOcOkP\"P-P.P3P0P/P/P6PfQ7QsT\"W#X$[E]7]A^F\\zXpWnRfKhEp<f6>7&6p5C4]7!6Z8QD7EsPFRnUxX__QcHcLdE^DX\\U4MkG9E]?N<X>E>FByHVIvMhPCP|QOQcQNQIQ9Q'PrPjPNOrOVO(MnK0J/Dk>1=59R;*@ZAiGhJXJ.J<F{DHCoA*@UA]B+D{GpH?JdL(LQM$MXM}N&NHNbNmN{O-O3O4O8O=ODOHO\\P+P8PqQeR8R_S?SXS^T(STSES9S\"RmRiR[RLRFRAR=RHRORcS:SxT9U`WsXJZ2\\.\\<\\c[~Y9X0UdRpQNPiOcOOOOOJONOPOPOUOWOWOYO]OaOcOjOtOxP!P*P2P5P>PGPNPYPrP{P~Q&O;M%J;C9@<?Q@pK)QAXkbMbCbB_S]![vZg[:ZFZ:YLY#YWYt\\N`ea@e;c0^d\\WV_SHRPOyKwIMGkFUK9M1RVV7U4U)SFQqQIPBOTOAO3","width":13.2,"boxes":"\"+]$:K%J8&rX(gV+$!2A63[C7eZ9)O;iF","pads":"#Ei:S(!mD+$xK;Y(3u>k3!7C%8vc9M8vcD+","padLength":7.29,"fork":[128,null,[0.433,0.612,"QG@'Qj@0QU@*R&@6Qa@-R!@5Qb@.Qi@/QN@)QL@(Q8@#Q\"?|P~?|PH?oPE?nOy?dOk?`OH?XO5?TN~?ONT?EN[?FMp?5NJ?BM9?)NA?@Mv?7ME?,Nx?MLK>vO4?SL?>sN6?>Ll>}MD?+L|?#Mi?4MC?+P1?iO??VP~?|P&?fQn@1Ps?yR;@;Q\\@,Rd@ER;@;S/@ORt@ISS@YSR@XSx@bT7@iTB@lTu@yT|@{U[A-UrA3VSACVyANW]A_X'AjY%B%YjB8Z'B@"],[0.905,0.968,"NkAxLYBPN]A{Q1A?MhB3JwBzJ~BxSH@jNiAxMBB=KTBjV+@.Rr@vOYAeN9B'QFA:_~>#QQA7OqA^Tg@Lh+<N[G>|c7=Ej:<*g|<QeN<{VJ@'GLCxJmB}bR=RD-DwEfDJJrB|Vh?~P>ATJQC'L&B^MTB8OXAeK]BhI]C>GtClFiD-FkD,EbDK"],null]},"marrakesh-market":{"map":"marrakesh-market","length":4980.025802,"road":"OmOmOmOlOjOgOdO`O]O^O^O]O]O\\OXOHO:O-O$N~NzNwNsNvO5OnPQQ.QZQcQuQbQ\\QfQ{R:RdS:T$T+T1T-S3P3KADX=h<8>[BmG}KNM/MiN#O$R!URWZX|YKY=Y#XkXMWjWHW6W4WaXb[f\\Y[&Y)VZTHR?PvP;P.P)P$P!OzOqOgO]OYOUOSOOOKOGOFOEONOSORO`P?QtTzWcYXYmXpV.R!M!HECYCwENHmKnMcN_O1OAOSO~P^QKR5RiSKTNT{UOV;W&WsXLXkY\"X%W*W1WHW_WeWzX$WaWbXeYwZmZ|Z#X3TjQaPEOsO^OGNiMOK=I8GPF.E@E6EnF>G@I+IkJ2J&IKH>FnE1E2FvH`JCK\\LLLvMCNPOkQ;RlT/U<VfX@XIWLV!TQS@RVR/QhQ7PrPNP'OcOOOGOKONOROSOTOUOUOWO[O^OcOgOjOlOmOmOmOmOmOlOiO_O<NUMpMDM2M.M5L}M!L{LjLOL3L:L:L-L/LsMGN2NxOKOcOkOmOoOvP.PZQBRHS;S+S8S?SKSaTLUiWIX_Y_Y]YAX>V^TdReQOQ3Q+Q*Q)Q/Q@QVQRQfQvR+RBS>U*VxXGY2Y@XkWZV'SZQ_PxPgP_PZPTPPPEP:P2P3P7P>PAP<OwONO<O5O7OBOXOrP.P9P6P2P)P$P\"O~OzOwOsOnOkOgOdOcOdObOcObObOaO_OcOiO{P1PMPlQ5QQQkRDR{S{U/VcWPVVUWTnS~S/R6Q)OYNeN]NZN\\N^N\\N_NoO)ODOZOgOlOm","width":13.2,"boxes":"\"R%%SN(R:+FL/i&1D%3Y>5QJ7IV:8L=4Y?nzC/SF+`I'mL#zN{JUm-Wu0","pads":"%6AD+%@y9M11P:S2\"|A}5vRD+6Bv;Y9l(:S<uLC%G%)C%JSU;YL6OC%V.w:SV9QC%","padLength":7.47,"fork":[128,[0.834,0.934,"E8KCENK;F\"K)FhJoH;J>I1J!JHIYK8I?L&I'LeHqMGH]MuHNNMH>NvH1OEH#OnGuP;GhPgG[Q:GLQnG=RKG,S6FuT)F^U)FCV1F'WgE]XnEBZ>D|[<Dd[DDb[-DhZHDyXnEBWeE^VGF!U;F>TBFWSVFlS!F{RAG/QuG;QVGDQ,GQPvGVPVG`P@GfP.GlOoGuOhGwOGH#O@H%O%H-NvH1N]H9NGH@N<HCMrHOMcHTM5HbLqHmLLHyL.I$KnI.KEI;K`I2K.IB"],[0.834,0.934,"Z8LDZ!L;Y7L!XZKjWHKCV;J|U;J\\T3J:SJJ#RgIlR/IZQ]IJQ<I@PqI3PVI*P7I!OyHvO_HnO@HdO'H]N_HQN?HHMvH<M@H,LiGzL'GfK.GMJ*G1HgFkG+FAE^EzCwEPBcE2BmE5CUEGDYE`FZF4GwFVISG\"JaGAK^G[LKGqM\"H#M_H5N*HANKHKNrHWO.H_OPHiOfHpP/H|PBI$PqI3Q,I;QdILR#IVS\"ItSRJ%TcJJUpJnWFKBY?L$[BLj]SMZ_%N3^}N1"]]},"rainbow-orbit":{"map":"rainbow-orbit","length":2679.273396,"road":"QFPqP@OyOXO9NvNNMxM/KxQJO=L`I4DK>L?.DUEzEZCH>-:4@gE+G\\I(IkEUE<I:KlMVO\"PCQuSwW)PQP6RgUwZ%^w_AZ~Y*X@XQYkZwX_WsX<Y}]wa\\]CZLX}XZY)WqWNX3Z#]Qb.]>Y=WIVfW&Xz[bZRYrYvZjZxY-XnYb[{^([@YVXRX\"WvXlVxU>T<S\\S4R|RrRvQRQ7QiR@R~SqU$VcY4\\w_b\\1YPW_VJU^U5U,UC]J\\jWkTCQkOMLvI@CF:qF;FNENBu=^5b>?DMF>E{C.:Z9K@1DnGbILJVG*HZJpL8M6MxNONzOCOiP4PcQ?N[KkM1N?ODPIQ[S-U8XM]^cR]o[BZ-Y}Z|]`bh]PYGWqWaXg[ocN`X[,YNYu\\[d9okd-\\$X+V+U(T`UHU?T>SnSZS]SpT;U\"V3X+XTW3V;UaU>U1U8U[VD[eYYVkT'Q[OJMMLYT7RDQ#OyNxMrL\\K$HlEVEoHgHlH]H<GaFnE_FjHEI2IJI:H[GDDGBoFOI9K@L{NCOjQHNJLkMONGODP<Q!","width":13.2,"boxes":"\"&h$/I&'!(',*$E+IP-*:.C}0A81Z{3o$5iK7J59fp;zv=Ds","pads":"#=[:S'WQC%/f8:S:X^C%","padLength":6.7}};
// END ADVENTURE COURSES
function circuit(map) {
  if (typeof map === 'string' && Object.hasOwn(ADVENTURE_COURSES, map)) return ADVENTURE_COURSES[map];
  return COURSE;
}
const NEUTRAL = { f: 0, b: 0, s: 0, d: false, i: false, h: false, r: false, l: false };

function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
function wrap(value, size) { return ((value % size) + size) % size; }
function mix(a, b, t) { return a + (b - a) * t; }
// Packed by tools/generate-courses.mjs. Read just the two adjacent samples.
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function pair(s, i) { return DIGITS.indexOf(s[i]) * 64 + DIGITS.indexOf(s[i + 1]); }
function bend(s, i) { return pair(s, i) * 64 + DIGITS.indexOf(s[i + 2]); }
function digitPair(s, i) { return (s.charCodeAt(i) - 33) * 94 + s.charCodeAt(i + 1) - 33; }
function branchValue(s, i, t) { return mix(digitPair(s, i), digitPair(s, i + 4), t); }
// Pickup stations and pad lanes are exact centimetres in three and two
// printable digits respectively. Restore the lane before removing its bias.
function station(s, i) { return (digitPair(s,i)*94 + s.charCodeAt(i+2)-33)/100; }
function padLane(s, i) { return (digitPair(s,i+3)+10000)/100-128; }
// The fourth value is physical metres per lap metre at logical lateral zero.
// Only the chosen road changes frame. Both rejoin the same lap coordinate.
function street(distance, course, lat) {
  const { road, width, length, fork } = course;
  const u = wrap(distance, length) / length;
  const side = fork && lat < fork[0] - 128 ? 1 : 2;
  const extra = fork?.[side + 2];
  const branch = extra && u >= extra[0] && u <= extra[1] ? extra : fork?.[side];
  if (branch && u >= branch[0] && u <= branch[1]) {
    const [lo, hi, data] = branch;
    const segments = data.length / 4 - 1, sample = (u - lo) / (hi - lo) * segments;
    const index = Math.min(segments - 1, Math.floor(sample)), offset = index * 4;
    const t = sample - index;
    return [(branchValue(data, offset, t) - 4400) / 80000, width, width, branchValue(data, offset + 2, t) / 3000];
  }
  const count = width ? road.length / 2 : road.length / 7;
  const p = u * count;
  const i = Math.floor(p), j = (i + 1) % count, t = p - i;
  if (width) {
    const wall=roadHalf(course.map,u)+1.2;
    return [(mix(digitPair(road,2*i),digitPair(road,2*j),t)-4400)/80000, wall, wall, 1];
  }
  const a = i * 7, b = j * 7;
  const curve = (mix(bend(road, a), bend(road, b), t) - 100000) / 1000000;
  const left = mix(pair(road, a + 3) / 100, pair(road, b + 3) / 100, t);
  const right = mix(pair(road, a + 5) / 100, pair(road, b + 5) / 100, t);
  return [curve, left, right, 1];
}

function boost(racer, seconds, kind, classSpeed, strength = 1) {
  racer.boostStrength = racer.boost > 0 ? Math.max(racer.boostStrength ?? 1, strength) : strength;
  racer.boost = Math.max(racer.boost, seconds);
  racer.boostKind = kind;
  racer.boostCount++;
  const top = roadTopSpeed(kartTuning(RACER_STATS[racer.characterIndex], racer.kit).maxSpeed * classSpeed * coinSpeedFactor(racer.coins), strength, false);
  if (racer.speed < top) racer.speed = Math.min(top, racer.speed + RACE_RULES.boostKick * strength);
}

function rampRise(at, lateral, course, stage) {
  const ramps = WORLD_RAMPS[course.map];
  if (!ramps) return -1;
  const spacing = course.length / RAMP_SAMPLES;
  const length = rampSampleCount(spacing) * spacing;
  for (const [fraction, halfWidth, height, pattern, x=128] of ramps) {
    if (!activeAt(pattern,stage)) continue;
    const distance = wrap(at - fraction * course.length, course.length);
    if (distance <= length && Math.abs(lateral-(x-128)) <= halfWidth) return height * distance / length;
  }
  return -1;
}

function updateJump(racer, previousAt, seconds, disabled, classSpeed, course) {
  const rise = rampRise(racer.at, racer.lat, course, racer.stage);
  if (rise < 0) racer.rampLock = false;
  if (racer.airHeight > 0) {
    const gravity = RACE_RULES.gravity;
    racer.airHeight += (racer.airVy - gravity * seconds / 2) * seconds;
    racer.airVy -= gravity * seconds;
    if (racer.airHeight > Math.max(0, rise)) {
      if (racer.trickTime !== null) racer.trickTime += seconds;
      return;
    }
    racer.landImpact = Math.max(0, -racer.airVy);
    racer.landCount = (racer.landCount ?? 0) + 1;
    racer.airHeight = racer.airVy = 0;
    if (racer.trickTime !== null && !disabled) boost(racer, RACE_RULES.trickBoost, 'trick', classSpeed, RACE_RULES.trickStrength);
    racer.trickTime = null;
  } else if (!disabled && !racer.rampLock && !(racer.rampCooldown > 0) && rise >= 0 && racer.at > previousAt && racer.speed > RACE_RULES.rampMinSpeed) {
    racer.airHeight = rise + 0.05;
    racer.airVy = jumpVelocity(racer.speed);
    racer.trickTime = null;
    racer.rampLock = true;
    racer.rampCooldown = RACE_RULES.rampCooldown;
    racer.hop = 0;
    racer.jumpCount = (racer.jumpCount ?? 0) + 1;
  }
}

function endDrift(racer) {
  racer.drift = racer.driftTime = racer.driftEntrySpeed = racer.charge = racer.level = 0;
  racer.driftArmed = false;
}

function prepareDriver(racer, seconds, disabled, smart, classSpeed, course, elapsed, driftPressed = false) {
  const { f, s, d } = disabled ? NEUTRAL : racer.input;
  const motion = course.ramps ? null : courseMotion(course.map, wrap(racer.at, course.length) / course.length, racer.lat, elapsed, racer.stage);
  const glide = motion?.kind === 'glide';
  const airborne = racer.airHeight > 0;
  const pressed = !disabled && (driftPressed || d && !racer.driftHeld);
  racer.driftHeld = racer.input.d;
  const offroad = Math.abs(racer.lat) > roadHalf(course.map, racer.at/course.length%1);
  racer.steer = s;
  racer.throttle = f;
  racer.boost = Math.max(0, racer.boost - seconds);
  racer.padLock = Math.max(0, racer.padLock - seconds);
  racer.hop = Math.max(0, racer.hop - seconds);
  racer.rampCooldown = Math.max(0, (racer.rampCooldown ?? 0) - seconds);
  racer.wallCooldown = Math.max(0, (racer.wallCooldown ?? 0) - seconds);
  racer.itemCooldown = Math.max(0, (racer.itemCooldown ?? 0) - seconds);
  racer.shieldTimer = Math.max(0, (racer.shieldTimer ?? 0) - seconds);
  racer.magnetTimer = Math.max(0, (racer.magnetTimer ?? 0) - seconds);
  racer.spin = Math.max(0, (racer.spin ?? 0) - seconds);
  if (!racer.spin) racer.stall = false;
  racer.invuln = Math.max(0, (racer.invuln ?? 0) - seconds);
  racer.respawn = Math.max(0, (racer.respawn ?? 0) - seconds);
  racer.bumpCooldown = Math.max(0, (racer.bumpCooldown ?? 0) - seconds);
  if (glide) {
    endDrift(racer);
    racer.hop = 0;
    racer.trickTime = null;
    return motion;
  }
  if (pressed && airborne && racer.trickTime === null) racer.trickTime = 0;
  if (pressed && !airborne && !racer.hop && !racer.drift) {
    racer.hop = 2 * RACE_RULES.hopVelocity / RACE_RULES.hopGravity;
    racer.driftArmed = d;
  }
  if (smart && pressed && d && !racer.drift) racer.driftArmed = true;
  if (!d || airborne && !smart) racer.driftArmed = false;
  if (racer.driftArmed && !airborne && (!smart || !racer.hop) && canStartDrift(racer.speed, s)) {
    racer.drift = Math.sign(s);
    racer.driftEntrySpeed = racer.speed;
    racer.driftArmed = false;
  }
  if (racer.drift && (!d || racer.speed < RACE_RULES.driftCancelSpeed)) {
    if (!d && !disabled && racer.level) {
      const times = RACE_RULES.turboTimes, strengths = RACE_RULES.turboStrength;
      boost(racer, times[racer.level - 1], 'miniTurbo', classSpeed, strengths[racer.level - 1]);
    }
    endDrift(racer);
  }
  if (racer.drift) {
    racer.driftTime = (racer.driftTime ?? 0) + seconds;
    if (!airborne && !racer.hop && !offroad) {
      const tuning = kartTuning(RACER_STATS[racer.characterIndex], racer.kit);
      racer.charge = driftChargeFor(racer.charge, s * racer.drift, tuning.driftCharge, seconds);
      racer.level = driftLevelFor(racer.charge);
    }
  }
  return motion;
}

// Both flight types use distance for vertical motion, even after a hit.
function updateGlide(racer, seconds, next) {
  const height = next?.height ?? 0;
  const wasFlying = racer.airHeight > 0;
  if (height > 0 && !wasFlying) {
    endDrift(racer);
    racer.hop = 0;
    racer.jumpCount++;
  } else if (!height && wasFlying) {
    racer.landImpact = Math.abs(racer.airVy);
    racer.landCount++;
  }
  racer.airVy = height > 0 ? (height - racer.airHeight) / seconds : 0;
  racer.airHeight = height;
}

function applyTrackBoost(racer, classSpeed, course, next) {
  // A slow crossing can outlast the regular strip cooldown. Re-arm on exit.
  if (racer.onBoostLane && !(next?.ground && next.boost)) racer.onBoostLane = false;
  if ((racer.padLock && next?.kind !== 'launch') || racer.onBoostLane) return;
  if (!next?.boost) {
    if (racer.airHeight > 0) return;
    let onPad = false;
    const at = wrap(racer.at, course.length);
    for (let i=0; i<course.pads.length; i+=5) {
      if (wrap(at - station(course.pads,i), course.length) < course.padLength && Math.abs(racer.lat - padLane(course.pads,i)) < 2.6) {
        onPad = true;
        break;
      }
    }
    if (!onPad) return;
  }
  boost(racer, next?.duration ?? RACE_RULES.padBoost, 'pad', classSpeed);
  if (next?.ground && next.boost) racer.onBoostLane = true;
  racer.padLock = RACE_RULES.padCooldown;
}

function advanceDriver(racer, seconds, elapsed, laps, disabled, smart, classSpeed, course, motion) {
  const { f, b, s } = disabled ? NEUTRAL : racer.input;
  const [curve, left, right, stretch] = street(racer.at, course, racer.lat);
  const half = course.width ? left - 1.2 : 12;
  const offroad = motion?.kind !== 'glide' && Math.abs(racer.lat) > half;
  const airborne = !!WORLD_RAMPS[course.map] && racer.airHeight > 0 && motion?.kind !== 'glide';
  const tuning = kartTuning(RACER_STATS[racer.characterIndex], racer.kit);
  const boosting = racer.boost > 0;
  if (motion?.impact && !racer.inCrossing && racer.speed > 12) {
    racer.crossingHits = (racer.crossingHits ?? 0) + 1;
    racer.crossingSpeed = racer.speed;
  }
  if (motion?.impact || racer.inCrossing) racer.inCrossing = !!motion?.impact;
  let top = roadTopSpeed(tuning.maxSpeed * classSpeed * coinSpeedFactor(racer.coins) * (motion?.speed ?? 1), boosting ? racer.boostStrength ?? 1 : 0, offroad);
  let speed = racer.speed;
  if (!airborne) {
    if (racer.drift && !boosting && !offroad) top = driftTopSpeed(top, racer.driftEntrySpeed, racer.driftTime);
    const spinDrag = racer.spin > 0 ? (racer.hitItem && racer.hitItem !== 'banana' && racer.hitItem !== 'pulse' && !racer.stall ? 30 : 22) : 0;
    speed = drivingSpeed(speed, top, tuning.accel * (motion?.accel ?? 1), f, b, boosting ? RACE_RULES.boostAccel : 0, spinDrag, offroad, seconds);
    speed = eventSpeed(speed, motion, seconds);
  }

  const turnRate = steeringRate(speed, tuning) * (motion?.steer ?? 1);
  const blend = racer.drift ? driftBlendFor(racer.driftTime ?? 0) : 0;
  racer.bodyYaw = mix(racer.bodyYaw ?? 0, kartDriftYaw(racer.drift, s), 1 - Math.exp(-10 * seconds));
  let yaw = s * turnRate * (speed < -0.5 ? -1 : 1);
  if (racer.drift) yaw = driftYawFor(yaw, racer.drift, s, turnRate, blend);
  else if (racer.hop > 0) yaw *= 1.15;
  if (airborne) yaw *= 0.4;

  const along = Math.cos(racer.angle) * speed - Math.sin(racer.angle) * racer.slip;
  const side = Math.sin(racer.angle) * speed + Math.cos(racer.angle) * racer.slip;
  const t = wrap(racer.at, course.length)/course.length;
  const follow = Math.cos(roadRoll(course.map,t)) * curve * along / clamp(1 - curve * racer.lat, 0.6, 1.4);
  const lookAhead = racer.drift ? 0.6 : 0.5;
  const future = racer.lat + side * lookAhead + (yaw - follow) * speed * lookAhead ** 2 * 0.5;
  const bounds = forkLimits(course.map, t, racer.lat, racer.stage);
  const centre = bounds ? (bounds[0]+bounds[1])/2 : 0;
  const edge = bounds ? (bounds[1]-bounds[0])/2 : half;
  const gliding = motion?.kind === 'glide';
  const steerable = !airborne && !gliding && !disabled && smart && speed > 3;
  const avoid = steerable ? islandAvoid(course.map,t,racer.lat,future,speed*1.25/course.length) : 0;
  const danger = steerable ? assistStrength(racer.lat-centre, future-centre, edge - RACE_RULES.kartRadius) : 0;
  if (avoid) yaw=mix(yaw,clamp((Math.sign(avoid)*.46-racer.angle)*3.5+follow,-turnRate,turnRate),Math.abs(avoid));
  if (danger) {
    const safeHeading = -Math.sign(future-centre) * 0.32;
    const correction = clamp((safeHeading - racer.angle) * 3.5 + follow, -turnRate, turnRate);
    yaw = mix(yaw, correction, danger);
    speed -= Math.min(Math.max(0, speed - 13), danger * RACE_RULES.brake * 0.5 * seconds);
  }
  racer.assist = danger;
  if (gliding) {
    racer.angle = leapAngle(racer.lat,s,motion.leap,racer.angle,seconds);
    racer.slip = 0;
    speed = leapSpeed(speed,motion.leap);
  } else {
    const turn = yaw * seconds;
    racer.angle = wrap(racer.angle + turn - follow * seconds + Math.PI, Math.PI * 2) - Math.PI;
    const grip = airborne ? 0.4 : racer.spin > 0 ? 3 :
      racer.drift ? driftGripFor(blend) : motion?.grip ?? driftGripFor(0);
    racer.slip = (racer.slip * Math.cos(turn) - speed * Math.sin(turn)) * Math.exp(-grip * seconds);
    if (motion?.push) racer.slip += sidePush(motion,speed) * seconds;
    if (racer.drift && !airborne) racer.slip -= racer.drift * Math.abs(speed) * driftPushFor(s * racer.drift) * seconds * blend;
  }
  racer.lat += (Math.sin(racer.angle) * speed + Math.cos(racer.angle) * racer.slip) * seconds;
  const hullWidth = kartWallReach(Math.sin(racer.angle - racer.bodyYaw));
  const wall = clamp(racer.lat, (bounds?.[0] ?? -left) + hullWidth, (bounds?.[1] ?? right) - hullWidth);
  if (wall !== racer.lat) {
    const outward = Math.sign(racer.lat - wall);
    racer.lat = wall;
    const cs = Math.cos(racer.angle), sn = Math.sin(racer.angle);
    const impact = outward * (sn * speed + cs * racer.slip);
    if (impact > 0) {
      const parallel = (cs * speed - sn * racer.slip) * wallParallelKeep(impact);
      const rebound = -outward * impact * RACE_RULES.wallRestitution;
      if (Math.abs(parallel) > 4 && outward * sn < 0.75 && outward * sn > 0) {
        racer.angle = mix(racer.angle, parallel > 0 ? 0 : Math.sign(racer.angle) * Math.PI, 0.35);
      }
      speed = Math.cos(racer.angle) * parallel + Math.sin(racer.angle) * rebound;
      racer.slip = -Math.sin(racer.angle) * parallel + Math.cos(racer.angle) * rebound;
      if (impact > RACE_RULES.wallImpact && !racer.wallCooldown) {
        racer.wallCooldown = RACE_RULES.wallCooldown;
        racer.wallCount = (racer.wallCount ?? 0) + 1;
        racer.wallImpact = impact;
        if (racer.drift && impact > RACE_RULES.wallDriftCancel) endDrift(racer);
      }
    }
  }
  racer.speed = speed;
  const previousAt = racer.at;
  racer.at = Math.max(-35, racer.at + (Math.cos(racer.angle) * speed - Math.sin(racer.angle) * racer.slip) * seconds / clamp(1 - curve * racer.lat, 0.6, 1.4) / stretch);
  const next = course.ramps ? null : courseMotion(course.map, wrap(racer.at, course.length) / course.length, racer.lat, elapsed, racer.stage);
  if (motion?.kind === 'glide' || next?.kind === 'glide') updateGlide(racer, seconds, next);
  else if (WORLD_RAMPS[course.map]) updateJump(racer, previousAt, seconds, disabled, classSpeed, course);
  const line = course.length * racer.lap;
  if (racer.at >= line) {
    const crossedAt = Math.round(elapsed - seconds * 1000 * (racer.at - line) / Math.max(0.001, racer.at - previousAt));
    racer.bestLap = Math.min(racer.bestLap ?? Infinity, crossedAt - racer.lapStarted);
    racer.lapStarted = crossedAt;
    if (racer.lap === laps) {
      racer.finish = crossedAt;
      racer.trailingItem = null;
      racer.drawUntil = 0;
      racer.at = line;
      racer.speed = 0;
      racer.slip = 0;
      return;
    }
    racer.lap++;
  }
  if (!disabled) applyTrackBoost(racer, classSpeed, course, next);
}

export function racerTrackVelocity(racer, map) {
  const course = circuit(map);
  const [curve, left, right, stretch] = street(racer.at, course, racer.lat);
  const cos = Math.cos(racer.angle), sin = Math.sin(racer.angle);
  const slip = racer.slip ?? 0;
  const hullWidth = kartWallReach(Math.sin(racer.angle - (racer.bodyYaw ?? 0)));
  const bounds = forkLimits(map, wrap(racer.at,course.length)/course.length, racer.lat, racer.stage);
  return {
    at: (cos * racer.speed - sin * slip) / clamp(1 - curve * racer.lat, 0.6, 1.4) / stretch,
    lat: sin * racer.speed + cos * slip,
    minLat: (bounds?.[0] ?? -left) + hullWidth,
    maxLat: (bounds?.[1] ?? right) - hullWidth,
  };
}

export function projectDriver(racer, input, dtMs, elapsed, settings) {
  if (!(dtMs > 0)) return;
  racer.input = input;
  const count = physicsSubsteps(dtMs);
  const tickMs = 1000 / RACE_RULES.physicsHz;
  const smart = settings.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[settings.difficulty];
  const course = circuit(settings.map);
  for (let i = 0; i < count && racer.finish === null; i++) {
    // Match the authority on full ticks and use one partial tick for rendering between them.
    const remaining = dtMs - i * tickMs;
    const seconds = (remaining + 1e-8 >= tickMs ? tickMs : remaining) / 1000;
    const disabled = racer.spin > 0 || racer.respawn > 0;
    const tick = elapsed - Math.max(0, remaining - tickMs);
    const motion = prepareDriver(racer, seconds, disabled, smart, classSpeed, course, tick);
    advanceDriver(racer, seconds, tick, settings.laps, disabled, smart, classSpeed, course, motion);
  }
}
