// Generated from the shared driving sections in room.server.js.
import { eventSpeed, forkLimits, islandAvoid, RACE_RULES, ROAD_BANKS, bankDriving, bankYaw, roadHalf, sidePush, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, WORLD_RAMPS, activeAt, RAMP_SAMPLES, COURSE_ZONES, LAUNCH_RUN, runUp, flights, flightHeight, leapSpeed, leapAngle, flightSteer, courseMotion, coinLayout, coinLane, nearbyCoinIds, scatterCoins, expireDrops, claimDrops, coinSpeedFactor, physicsSubsteps, rocketStart, botKit, garageStats, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount } from './race-rules.js';

const COURSE = {"length":2116.341041,"road":"YTBdteDYcSdud9Ybwdud2YbTdudxYa6duduYajdtdtYaOdtduYZ6dsdvYZndsdwYZUdsdxYZAdsdzYYsdsd0YYXdsd1YYAdud2YXmdxd1YXKd3d0YWqd/dyYnseGdwYoIeKduYkOeKduYgeeFdwYc0d+d0YZLd2d8YVhdxeIYRxdueWYN2dsenYJtdse6YFQdsfPYAZdsfkX7Adsf0X0/dsf5XuLdsfzXmYdsfjYZ9dtfOYeKdtfCYSndtfIYGsdsfhX57dsgQXrydshQXbtdsiZXJDdsjkWzKdskrWZjdsloV8YdsmSVdCdsmoV+4dsmuWXPdsmmWgtdsmYWmWdsmMWoudsmFWoDdsmHWkUdsmQWdNdsmeWSLdsmtWCTdsm2Vk2dsm2VxKdsmrWNtdsmUWjSdslwWzgdslGW/pdskaXIodsjzXPEdsjUXTXdsjAXVpdsi2XV5dsi0XRXdsi2XJOdsi5XOVdsi6XRJdsi7XSFdsi9XRXdsjDXPCdsjPXLBdsjiXFHdsj8W89dskWWx9dsksWjXdsk5WlWdsk5W50dskvW/2dskjXB7dskbXAtdskgW8UdskyW0cdslOWoVdslvWWmdsmPV9GdsmoVYmdsm2R2VdsmwSpldvmLU9geDlIWjDexjqXt8f6h6YxRhdgQZ/SjQe/bxsk0eIexGl9dsi4ymqdkjl0mudkeb1mKdmblVlIdwaFfjreOZJwh9fGYa4gVgYXq8e8iAWqydvjvU9Qc8lLRbLcbmMK9rYJmuL+XZWmmSAMcll1VU/dakoXDVepjBYLOgQhPZKfiBfvaWPjxeqcK3lNd/fXPmOduixRmxdsfxnmtdsdJwmEdtbPfk/d1Z+pjgeOZFWhyfAYW7gMgNXq6e8htW6aeAjCV+jdOjoUwzcUi8Vghajf9XHSX9bBXOBVzW0XTSU1U/XXVUoUpXaTUoUoXcSUoUoXdXUoUoXdgUoUoXcrUoUoXaxUoUoXlvUoUoXroUoUoXlcUoUoXeeUoUoXWeUoUoXNLUoUoXCTUoUoW1kUoUoWmsUoUoWVmUoUoWDEUoUoWNUUoUoWfbUoUoWuQUoUoW6OUoUoXDzUyU4XLXVrWQXROXyZiXVkaadsXYicPgwXaKdFiYXFjdfjXWfcdpjzWyFdsjuXEbdsjPXV4dsidXmQdtheX1mdwgdYEHd1fjYSDd7e3YfueAedYtaeDeUYp1eAeYX8hd7ekYBjd2euYGadwewYLFdteqYPodueeYUEdxeOYYbd3eBYcueBd3Yg/eOdxYlRecduYpkepdsYwSewdsYxiewdsYq9enduYkteadyYereLd5YYud9eGYSwd0eYYMpdvevYGRdtfGX/gdtfWX4OdxfbXwQd2fTXzRd7fBY6Ld/ewYnOd/euYWwd7fAYG0d3fvX1odyg4XhPduiPXG2dsjpWiAdsk8VrKdsl6UWDdsmjTgydsm6VAvdsnDVXVdpnEVL+dgnEUW4dXnESJ/dOnEMTDbznENYPc2nESsjdQnEUyKdZnEVohdinEV4KdqnDVU0dsm1R3fdumOUofd+lMWdAenjwXssfqiAYtHhIgWZtIiwfFa5ckHeOcd4k9dzao7lTdsZkilPdsZtulKdsZ6QlSdsaLFlpdsahrmHdsa/8mkdsbn/m2dsckBm2dscPvmedsbUGlrdtaaMkcdxZnji5d3Y8PhWd9YWegIeDX0RfYeGYlDfHeCZGYfLd8Y9NfQd2Y0yfMdwYtGe+dtYmIepdwYf0eSd1YaHeBd8YU+d2eCYQVdweHYMKdueI","boxes":"\"yC\"yC\"yC\"yC\"yC(ks(kq(kp(kp(kp+IH+IL+IP+IP+IP.`X.`W.`V.`V.`V2ja2ja2ja2ja2ja6rU6rU6rU6rW6rX","pads":",Zz8G,ko>k,|dE16&!:!6&!CW6Gj>k&=b:5&NW9p","map":"palm-cove","ramps":true,"padLength":7.41};

// BEGIN ADVENTURE COURSES
const ADVENTURE_COURSES = {"sky-harbor":{"map":"sky-harbor","length":2531.241442,"road":"OeP-P1PnR#R:UsTf[2Y']Z`AUVZ0Fr@$=c6b:o6q=DBrE9T)P;WnU|VXV}U(U1THT=SxSYSdS@T\"T?U8XcX*a&^+eCd}cVfo\\D]mT\"N#QCNPU6_g[U^BZXAvI;6s9~9p8m:u7'AsA?JsPjQ^U\\UuY\\Y-]5\\#]_]N\\3]UXcX~VPU|TjSrSQR\\R^Q}R)QXQeQBQMQ:Q<Q7Q5Q6Q5Q9Q:Q@QEQLQbQ\\QcQaQwQoR$Q~R1R%RVQzT2S,Xt_d_zi4ekiQgahmhCgGhYd|jEY]VgSCO\\PBN|OQOJOROiOcP\"OvP,P)P/P0P+P2OxP2O4OnLiIUG\"2u9*405]3E24582Y8$4\"?$?dG(M:LhP,O6P3OxP/P*P2P/P6P4P9P5P@P;PTPIQ,Q0RYU2Uwbt^ql6hhmhnKmipzl8qcg{jj_kViVMNiP.K4LJF_I'AgCd=T=(;=8S;q9P?4@hDXJRJ|R{Q&V=TxV!V>TCU>QgS'LYLgD';7:n094[,H11+)/#-?+h:#38H0F\\RXV6YN]2]~bX`6a{_)XXYMJFOv?oC9;B:A:77a:~8>>+AUA_D<C:B6BN>=?h;w<@;x:s=/<5>@>\"?&>R?Y>l@aAWC\\OKKlco]<fag.eZfqeSh]bhd:\\-U3T{NzPTNhO7NQNoMhN;LSM&JeJMI*GfHIH+HdIHITJuJVL\"KQLbLHM.M*MQMTMsN!N:NTNcO1O1OkO]PHP,PvPXQaP2UQS\\]ze{cjh1eQg?egg-eygggdVY[{PkQ@PVPGP,OvO{","width":13.2,"boxes":"\"g:(5X,),,tR17n5cv8>z","pads":"#?,:S#?,C%({ZD+,Nn;Y7L09M7_\"A}","padLength":7.59,"fork":[128,[0.1295,0.227,"?6Ic7.Lq8kL16-M<HnFPLHEIFYG4XMB7)7SXZdAb?7Ib]YA%PzD0ROCgSPCNN=DuXeB1]\"A1]y@|tu<TtA<]u|<CjC>G`i@B`p@@WMBNVMBeWqBET=C;SECQS.CWSGCQR8CmQ\\C}PMD<RDCjPsD2O6D\\MjE%N^DkL_ECJ-F+IkF4EqGJB}HF"],null]},"coral-reef":{"map":"coral-reef","length":2438.114601,"road":"NNNmO6O8P(OWQzPvT)T#V@X&XP[;ZL\\T\\4Z{[fYBY9X!W1V^TyU:R6SrOYPWLuL6J5GaG]D7E?AaBdA/@?Ae@jC+D3E4I,GyMdKSPEP6RTR_UUW6Z-m=g2j8jAk,nUjto.j,lJh[f+f0R\\Z0JIJ*F?D2Bt?+@#;K=!>a<`BuB1F1GyI-LAKdN\\M_O;O'OQO]OaOjOjOrOrP'OyPCP2PfP]Q?QlR#R}RiTzSgVsV*Y7Yq[u^{^lcob\"e}e:e:fwcee8ab`~_/[$[~TZX)OtPTLGJWIeG*GuF[F}H[G?KDJ5O/P(SwYjYQcu`Gf(f=d:gE`2`mYdPPPv@OF::a;=:X7k;r:L>HAoB)HvFKL7K#N(N<OuPuQdT!S\\W:UhY\"YYWyXdV\"TsS-N!O9F|J4C{C_BzA5C=CMD`GfFvKII_MDM)O(OhPbR:R8THSbUoU.VoVxW[X=X.XiXDWtX4V:W$TlTiSKROR8PwQ7P0PRP$P#P&O|P0P3PBPeP^QKQ&R!QpRTRcS*SWS_TQT8UNT}V1V*VnW2WEW}WxX}X[Y0Y:XhXsXQXZX0WiW_VKV~U:UeTCT6SXS#RwR4RDQaQzQLQRQ;Q3Q.Q(Q!PhPnP_PdP\\P[P[PZP^PaPcPnPjPxPsQ#Q!Q-Q1Q9QFQHQdQXR.QyRSRbR`RkRdRkRcR7RQQYQnQ'PvP[P6P:OyP$OtOwOyOtP)P\"PFPKP|R<QmX(T>_2_wb}gidPgqcZ\\v_1FuMT@k=O@U>PBcExF.KDI`MYLfN:NXNQ","width":13.2,"boxes":"!y3%t*'m^*Ds2:a3G#5qr:3)","pads":"%!*9M%!*D+2\\GC%2vA;Y4<#>k4|r>k9K&:S9K&C%","padLength":7.31,"fork":[128,null,[0.371,0.477,"N[AuMmAbNsA{NEApO~B8PhBKW!D0V+CvdCHO`pG8c|HBbAGi^BFIZtE?\\MEnTnCTW}DKO*B#GK@2H/@A46<B;T=b55<R0T;d8k=1;I=`:a=R?Y>OC\"?4C0?7CU??Gh@8Id@cG?@/JZ@wMPA[K;A(M(AQOXB/NNArOcB1QqBfQ!BQSnC:UCCb"]]},"kyoto-bloom":{"map":"kyoto-bloom","length":2492.935754,"road":"OBOMOWOUOWOWO^OZOgObOqOpO|P\"P'P0P.P2P1P3P1P7P3P@P6PZP;QSQ`SSVXV|`(\\yfzeceKfyd9gP_U^vX<PFO~FFH`>&AZ:t:X<<9_@9?sESILK]R~QuYlW,`M]cd/e(e-gGdzg1cQc!`m\\\\]6XVZ/V#W9T#T?R(QaO}NOMtK^KvI;J)GlHGGAG2GCG(GaGbH;HmI+JUJ6LiK_NQMyOyP*Q+QgQ~RbR[S,S#SiSKTGT)U(T~UjV%VOW(W2X\"WqXoXOY>Y+YOYTY`Y`Z.ZkZ][=Z|[2[&[E[D[2[NZf[(Z&Z$Y.XKX#VKVcT8U4RUS4Q@Q<PGO~OdO3O6NoNuNRNaM}N@M6MQL5L,K!J4I\\H+H/F/Fu?eC,9[927}5{6H1/5u2{6:5o7.;C8\\HNDVNTOoPWQ\\QUR%Q~R>R7RCR?RDR@RLR>RkRmS3SASiTGTVV'U[X#VyYhY-[g\\!]t_T_ubdaRcZbDa^a}^s_x]@]Y\\N\\][][,[$Z|ZgZ0Z>YCYZY=Y+YsYrZl[a[`\\|\\4\\=\\#YsZuWUXDUxV\"TCS]S,R4R3Q@QQPfP}PMPXPBPEP5P<OsOtO3N@M{JpK{EkHNA8B@<g9F:s7Y:M9.;7=f=GC@@pG&E_J=JEM=NhOvR*R#T+SXU'T\\U4U>TjUCSHStP`NBM'HNI7D#E\\B]BqCQBTEJE'H)IEK>NnNpSXR;V]U%X<WgYmY%]\"^Za8hte0f`eZfSf4ezg;cVfX]a\\fX<SwTHR#RLPeQ7OvP=O]O]OSOOOL","width":13.2,"boxes":"\"\\n(C3+j)0Vy3678Jr;I}","pads":"#xn9M#xnD+)lKC%*xR;Y1j}>k45&9M9nmC%","padLength":7.48},"dutch-windmills":{"map":"dutch-windmills","length":2539.072024,"road":"N^NvO5O-O6O5O<O:O@O>OBOBOBOCOBOAODODOGOHOGOHOIOIOIOKOJOKOHOYOOOtOlP4P3PRPYPuQ$QEQ`R+R}SBVrUyZMY/[9[IZ(ZqX)X(V<UmTSS%SFRRSNTOU\"YbXI_y]t`sbEZm^(QHR,GSC9@'8q=h<CA=H+H]R2PRbA]&gvfVf.f}f$gEeqgLe[h-d%d7a)^U^#[t[hX~YUUyW5S9TUPvQ]NEN]KJJ`HHF9F#CrDrDTE0FhFNI*H3K#J;L#KpLcLfM:MHMhM}N5NQNhONOFP&OtP6P.P7P7P6P7P5P5P4P3P4P3P1P/P.P+P+P(P(P%P%P%P%P\"P#P#P$P#P\"P#P!P\"P\"P\"P!P\"O~P!OzO~OoOvObOeOTOTOIOGO:O3O)O&NjNHN*KmLOEyI!>q@l:t9F;H8e?A?%DXG]I%L2K}N#MYNZNBNoNaO-O%O+O-O%O(NvNwNcN`NEN0MxMFM?LELTJWKCHHIKFWFxE4E%C~BkCuCuD.D<D$CKC3@8A(=3><=><_@=>hCwC?G+GcI_JfKhM7MFNfNOO.N~OHO<OMOHOROPOTOTOWOWOZO[O]O]O]O]O]O\\O\\OZO[OUOXOPOROJOJODOGO9O9O$NwN_N9N%LpM'K@KlK'K0K7K,KUKBL5L'MAM[O-OyR(V^VC[4Z/`}^Tfoe\\eofVeafteUg&eGgMdUg*`x\\O[/UTVHRgSSORPkM^NNL\\M#KFKKJ.IaI/HEH_H.HvIgJ!L-K[M/LbMeMKN.N&NLNONbNnNh","width":13.2,"boxes":"\"gi.HJ0T?46'5l\\8^%;Az","pads":"$\"[;Y(xQD+)(#;Y,Lh:S2um>k9yXD+:&F;Y","padLength":7.62},"giza-sands":{"map":"giza-sands","length":2452.359441,"road":"OpOpOpOoOpOpOpOpOpOpOnOnOkOhOeOZO]ONOUOCOeNZS`G:7Q<n6&8g7Z7$917X9v5G>8?dGN]mW+_?\\o_{`m^}`=\\x[xZ6VZW1RUT3PrQCP+OjOdOIOSOPOSOYOVO\\O\\O^O_O`ObOaOcObOdOdOeOdOfOeOgOfOgOgOgOhOhOiOhOjOiOjOjOjOkOjOkOkOkOkOkOjOkOjOjOjOjOjOiOiOjOhOiOhOhOgOfOfOcOcOWOaO=ORNgNxMmMALJJ7JTEYGtB&Bm?q>5>j<&?)@wA,F6DFH\"GXH`I+HfHsHBGPGWEyFREDEBEXE3F-F/FoGVG_I$HWJ6I?K{KrM;MsNQOiO[PtPPQ6Q(Q6Q:Q7Q5Q6Q3Q7QAQ?QfQPR1Q|RkRzSGS{T\"TkTXUbUAUuV/UOUvTISpRbOkP;J<M+F(GCBRA+?f<E=m;D<k<_;kB0@bD[DeFvH9I$K<K&NSM$QoP,U>U#Y7[b]3b^a(f9dTd1e]`gb\"]i\\?[cYuZX[(Zr[~[{[Q\\7Z;Z@XfW@W%TgUDS*SxRFRUQmQ_Q8PsP`OsP%N`O>MmN8L^LoJzJ%HZDhEP?(A/>3=#@d??D/F6GGK/IyJvJ{F~HUD)C&C3A_CKCzDeH'F|JrIgL(L.LxMFMTN%N!NNN@NvN^O;O2ObOlP.PVPXQ+PzQZQ>R#QrRQRVS*SQSmTuT_VjUqWz\\pMQL9CH7>;t7F9_7\\898q6:<l7[FxRmN1ObO5OZOMOeObOkOmOmOoOnOoOnOoOoOoOoOoOnOp","width":13.2,"boxes":"\"Wc&ns(?g+\"m--)4^*8b~","pads":"\"-|A})vL9M)vLD+'Ls:S3s%C%:3s>k","padLength":7.36,"fork":[125.5,null,[0.468,0.659,"SQDSS@DOS-DKR~DHRhDCRnDDRVD?RnDDRND=S%DIReDBS2DLS$DIS;DNS8DMSHDQS`DVSQDSStD[SRDSSDDPSADOQuD1RUD?O^C`PQCrLiC&LtC(I(B=GkB%DNAFAP@p?^@P;-?d;;?f8??79e?M8<?7<7?v@\"@WAd@tDnALEqA_HVB3I&B<KSBlKIBjN8CCMLC4Q&C}OsCdT@DeS>DNXqElXEEa_(GE_UGQfhIUg3IaiYJHg'I]aTH&_oGX\\jFk\\JFb[OFL"],null,[0.07,0.15,"L|B0MKB9L/A~KuAyN#BDNHBLMaB>L5B!N'BEN(BEM)B2H{ABIPALP^BxR(C79=>UQtC3]zF%70>4Ai@\"A0?v2V=P6/>'7)>56`>.84>E:v>oA%?tB%@'?~?bJDA]KOArFJ@sP`ByRvCHP4BoWYDO\\<E\\]qF\"gFH[m2JEq\"K]q&K^kiIyh5Hr"]]},"rio-carnival":{"map":"rio-carnival","length":2683.110206,"road":"OcOjOfO}OzP^PsR/RqTaV%X8ZD\\V`B_pbQ_x`G]>\\DXwVuSKQ\"M.I\\FvCOAe>%>Q;C>t>VBWDNG2ICK2M*N0OXP'PyQ*QSQZQpQmQtQqQ|Q^QWQ,PuP;OmO<N`NVN0NBN@NLNTNZNcNgNoNqNxNuN{NlNjNRNHN'MoMFM'LTL2KGJuIbH_GIF\"D}CAB^@dA&?O@|@LBMC6D_EJG.HdINJVK2L)LFL{M9M\\N%NGNyOGP$P^Q4QsR8RiS-STT$T@UBVLVyW_XPYyYmZ{Y`YQW~VgUjTDT\"S'S!R[RERBQDP|O1MeKcIJG\\DHDFB}B2@W?6;j;{82:R8D;?9c?=ACEcI7KMN$OzR\"SdUUVxXhYB[)Z6Z]YcYSXQWuW,VOUkU3TMSsS(RFQXPiP0OBO#NLN<N!MjMRM@M/LuLaLGL!L)KaLPL9NbNtTfY\\]kejcvgJe*fxdWhf^/YCSSMfKMGzFCCxBj@?@e>p@yA?AoC8?M<,;U7w:B8i:F8Y;'6FC5HMK(N4N\"NlNhNxN}O&O&O)O(O(O+O+O-O/O0O0O4O4O?O=OXO[P&P5P_P{Q/Q>QPQ\\QoQxR-R=RAR[R'R1Q!PZOCN]MbLtLKKcL)KHMJMWQ!S5TgV|V;WCT{TYQCOcLfJBH_F<F_E@GBG^IrK&LnN6OAPUQ'QwQmR+QpQmQTQDQ5Q%PzPrPbP\\P@P<O[OJN;MnL2MvD{<y=\"8@:+6p9r8?:e7v?!@DH[Q.O1PTPLPwPsQ$P{Q!PqPlPXPIP7P#OzOkOk","width":13.2,"boxes":"\"I0(%5)<8,.U2!K4nv:^z","pads":"\"ya:S(J?C%*aT9M*V-C%3Zf>k;?gD+;?g9M","padLength":6.71,"fork":[128,null,[0.077,0.136,"GvBPJ)C%JLC.H:BXE3AqCrATE=AsF1B)FDB-@e@oC'ABFTB1GpBOF|B;>T@BESAxG^BJHeBc>b@EC!AADvAjE,Ao@#@`@}@tA(@vAI@~D,AYBKA5D$AWHuBgIoB}JuC8MBCtPjDnQ2DyS$EMU'F'VkFXX#F|YEGGZcGo\\)H<\\UHL](H\\]tHv"],null,[0.887,0.961,"Y\"KtXaKiX7KZW8K9VJJ}U5JVS[J$RtIlP)HvOlHnL}G|ITF}L'GbE~F!EVEuIZF~=hCx=!Cg>ZD-?hDH?0D:==Cn<7CV=(Ci=vC{>&D!<jCb;lCM=+Cj=@Co=oCz<CCY<nCd>xD5?3D;9jC!?5D;H}Fn@`D]I7FuX:K[TNJ?WFK>X5KYX:K["]]},"iceland-lights":{"map":"iceland-lights","length":5022.064447,"road":"OyOuOrOkO`OVOIOAO;O6O.NxN]N9MfM[MpM}N+N=NONZN_NqOQQ5TXY}`}bo`v]GZaYBYEZ1[4[y\\&[b[$ZNZ>ZY[m\\w]@\\TZmXmW?VdVfW!WAWPVnUKSeR/Q,PSP,ORNXMEL4K3IhH,EzB}@;?iB+EaHwKTM~PcT&X/^Qb^dBcc`<[RWtV?V*V^WnYd[v][\\DUvL}D)=}:t<)@JEGHMI]IzIlHVF8Br=A9Z8h8[8i9?;:@%E2HrKELdM}NpOpPzR-S:THUVVdX$Y=Z4ZJZTX>VtU0S7Q5O7MRL1K'J!HBE:?Z8,968r9S=zDiI6KYLlMLMmM}N\"MwMkM\\MBM\"LVKzK+J.I4HWHIHjI;I}K!KqLRM/MdN2NTNhNqNuNtNtNpNtNyO#O.O>OQOcOrO{P!P!P!O~O~O}OyOxOqOdOINzN3M4L!J[I$GCDUCsC[D4EDFtHeJZLHN(OKPOQ1Q\\R1RGRmS3SSSdScSDRUQ;O[MoL)J<H)G+F7F.FiGuI8JLK`L_M;MPM:LMJ}IRGNE9CACgIJSl]9d\"egcz]+U*PVOZOdO~P8PFPIPFP@P9P4P0P.P/P3P:PDPRPeP|Q?QqReT/V7X`[s_@`[_p^O]_]q]f\\*Y-UySFQgPrPJP0OaNVL<I%ExD@EY?|9C7P6u6=6d94>]DcEPDGDWF8HVJsM'O/PfQmR.R*Q{QmQ[QFQ4Q$PpPYP9OqOTO?O6O/O$NtN`NIN*MTLhKiJaINH/GXHjJ7L(MeNkO;ONOVO\\OeOmOtOu","width":13.2,"boxes":"#Zh'8b+\\(01N3]E7@^?A{Eo#I\\}N=(Tdk","pads":"%/\":S%/\"C%,xz9M.rYC%1~K:S5,<C%5A_;Y9U\"9M<6,:S=hCC%R+#;YR;&A}V3bD+VSg9M","padLength":7.53},"venice-tide":{"map":"venice-tide","length":2463.181594,"road":"O]OaOeOcOeOdObOeOYO_OLONO4O%NrN>NHMXN$L_M>K/KNI$GwFXBjD3C(C*I^G?M#M:NkO}O\\P!OtOzOxOyOxP!OyP2P-PLP]PhQ)Q'QMQ>R)QqRMR=S+S*T'TrUGWqW3YvXk[;Zd\\|];^z`y`{dIbld^cv`hb`]!^$Y~YJW#TRT=QHR+OQPKN_NtN9N(N%MwM{MwM|N,N'NCN:NMNKNYN\\NdNkNsO-O(O=O6O>O=O=O@O:O7O7O0O5O>O6P'OGQTP~SOT;U>W\"VoXBWwY,Y'W{X+W]WMW\\W<X5Y@YT]0[n`K_LaRbs``a}^h]V\\7X|YOUAV|RkT$P9O{NDM-M'L'L:K[KmKDKQK9K<K(K!JyJbJzK2K2KpKYL2L'LFLRLHLCLIL]LGKlL!K'KGJVJaI~IgIPH}I0HsI$IVI8JJJ$K>K?L0LbLqMJMDM{MjNNN9NeNbNzO%O.O<O<OIOEONOKOPONOQOQOROSOSOTOROQOSO;OKNuO'N@N:MYM%L^K:KPGyIvD!EH@3>l=@9F<!:.<S?w?1CxBaD4DNCWBnCOC4CYCJCiDwDHF2EkFcFlFrF~FbFCF8E'ELC~DHCmC)D~D?G)HFIdMELXOZN^P3O}PCPLPJPMPKPJPLPRPPPiP\\P}PzQ-Q4Q6Q<Q;Q=Q=QFQGQ+Q0Q$Q\"P{PwPwPsPuPxPvQEQ\"R5QfSXP<Z&c_aPhReKfRenfsgqeSiP`L`}X&J,NuM4McM,M9M+L|MEMCMhN&N3NjN_OAO+OUOQO[O`O^","width":13.2,"boxes":"\"H]$$\\(5a0Jc47)9u#","pads":"#A,C%)6#9M)@PA}2&bC%521>k:h99M","padLength":7.39,"fork":[128,[0.335,0.4175,"KRB5L:B2O.B1O{BAO{B4RmB@SbBeStBXU|BoV\\C=W%C2XPCKY]CsY6D$Y)CqYdC[Z-CtZ,CcZECSZiCY[#C[[$C\\ZoCC[^D0\\^Dc[$C}\\'EE^CFA\\TD|]$F<_hG!^}Eb^GE|`!F1`pE2^cDO]PD3_7Cl[{B~XTB_ZPBaW1B7SYB0UYB4StB+"],[0.4465,0.531,"TIC/T2C3T!C8S)CDR?CXQKCgP8C|OGD9N4DCLwDVL4DmK!DhIsDmHrDtHYDkGzDGF<D$FVC}F*C;DdBqDnBlDYB8DDB3DGB4DhB\"EVB5F'BUFmBuGVC6HHCLIGCaJWCjL!D@L?D[L^D:NBDWNTDVO)D*PID+PTCvQNCUR)CKQoC;RJC.RKC-"]]},"mexico-fiesta":{"map":"mexico-fiesta","length":1747.760489,"road":"N~O,OAOIOAOIOIOFOUOXOPOlOzOdP4PTP(PkQKP`QURIQSRISER?SSU%SWU7WlV'Wq[XZ9[C_m_e_CcRelc<d@g/dqbWc7c&`{a.aM_7^b_V]a\\w^!\\8[2\\D[#Z%ZfZBZ6Y]Zf\\>Z4\\k`y^w`Le<exc|eLgud]b^e\\bT\\n]Y]9W!U&W\"T)RqT\"R9Q<R3Q%P8PzP7O]P/OeO>ObODO&OJO!NRO+NGMPN@MGK{LlK|J.JZJ:HXHXHcGOG2GSFpGbG=C;BoDD;M3[9B8X5(7A7L3f5O7>4f5;8)6Y52:\\<i5rB'Lt?)N}_SS$]Dlpgbh?r(v?mXm.r6lBj<pNipaTiSa5L\"J#L|;b3=;#6.0P5C5:0`4)6b3<4b;0:c7=F7PoGWOeW3Q{TEVpV*U2TBU}SeQ1S,Q5NEORNeLbLkM$LSKkLcN0M&N(Q}QDQUX'YOWT_$cP_Dd-iSeqefi)i9bw_\\f:[dR)[URpIhNjL1H6GfJBLhI2MaTdQCTT]5\\G\\ScXewc)eQh,eLe>h7eub;bsbw^J]>_!ZFWbZ7WAU7WCT|RlU\"RnP\\RUPxO1P;OONBNgN[N5M~NHNqMpO(QJO\"QSX[W=X$bagfbwfYj)fbi7o3kAhVjnjHg$h3izcC`(fF\\\"R_YMU\\Q]S|RcPxR(Q(OTPYOSMWOGM@I+M)Hx=O:v>28q5f906<1]5e5S0r3~6(2x4@7#3w3$<=?:5fL3`/Ng\\jl/f=bT`^eH^2WN\\HX2RfU4S^POQ<P~OOORObO7O2O:O-","width":13.2,"boxes":"\"AJ%w|(Mn+P=-WS1FD3D>","pads":"#$Q9M#$QD+'+SC%,eW:S.<M>k2dzD+","padLength":6.99},"paris-glow":{"map":"paris-glow","length":2530.976001,"road":"OhOhOjOiOhOgObOcOYO]OQOTOIOJOCOAOBO@OEOAONOYOjP\\PIS+QGX-U-_W_gd*gudagZb0a[\\KSiUKPqR#P#PUOzP%O{OyO{O{O}O~P$P'P)P/P.P.P.P0P.P0P0P1P2P1P1P.P/P*P*P\"OyOqO[OZO.O<N\\NkNUNWNONLNQNSNQNONONMNONMNTNtNiPKOZR;QYSrSnU)USUvVGVEV_V^W*VqVcVdU'URTtT}TmTbU%TrUaUeVrWsXNZ^Z8\\/[U\\Q\\?[c\\=Z-ZnX:XRV)UFSuR7R.PoQ(P@PSPEPIPJPIPLPOPEPTP#P7O*NbMZL)K^I/IJERFgBjCPCABDE]DOILJ<MMP1PaR|RiT2T*V5UWY-Wf[;Zo\\5\\t[o\\[ZDZ&X3V)UvSmT3RpS2R5RSQxR'QcQnQ?QDPfPRP&OROAN[NaM{N.MTMlLvM%LkLOMLM1NdNxPRQuRZTnTWVPU}VoVaV)VUTnU;SJSWQlQFOyNmM}L%L+J2J]IPIlI]IVJ!IiJ\\J?KmKmMPNDO\\QbQtTGSoU>TvU9U5U.U.U4UGTrTmTPT5T>T8T>T>THTzTjV:UWWaW%Y9X}[([E].^A_Lb^aGcNb3b~b@a+aH`naP_M`^]%]TZ5YKW9UKT@QSQVNQO9MHMvM@MHMHMEMQMTMQMQMPM`M>M1LcL'KJE6GP9|=,9K8}:&8z:96d>T=kFEMbM8Q_PUQzQ[RPR4S1RnSaS_SmS}SXSYS4R~RiRJR:QTQ^PqQ)PAPXP%P+OsOpOlOjOi","width":13.2,"boxes":"\"o?$De(@<+(i0bP4hp9,+","pads":"#\\d>k)SDD+*CL:S2P.9M2P.D+32hA};_g>k","padLength":7.59},"kenya-safari":{"map":"kenya-safari","length":5007.518841,"road":"OmOlOrP1Q$R^UUZD_]csafV;Hp@c?ZDgH;K'M(NGO(OBOKOPOSOUOWOYO\\O`OcOgOiOkOlOkOlOlOlOkOlOlOnOtP\"P5PLPmQBR?TNXa]ucFeqf#_pXPTZRiQrQ;PZOAM,IhF6D*E~P0_BdP]sLq?*BiQp_GbN[]Q[J~H.H:JEL0MwOPQ\"RhU:Xl\\g_I_6\\MXWTHP<M*J!FMB&=%9{9K<1ADFJI{L:MON\"N+MpM@LZKpK/JnK$L,N4QvVW[%^)_T^CZ_V(R7OjNUN6NJO!OuPlQOQ{R5RBRFRCR<R3R+R&R%R'R;R.R*R\"QxQqQjQeQcQbQfQkQzRTTkY!_DdGesdm`hX^NcFQA)>x@>CbHXLENdP*PoQ5QKQ\\QqR*RDR\\RtSHSfT=U.V*V}WZWqWiWGVlV)UIT{U7U#UEUbUgUGTiS{S0RHQOP;NZLMIeH9G<G9G}I'J.JpJ<GABJ<09/8@8]>PI)LtK=GMEeJKU|`YeFf^fuf|ad[tYnWzV!T)QiM~Fd=m9v8x8O8S<<C~G{I2I<I?I~KxOQTKY6[RZ>UlOGJcHUHhJ+KTL_MSN9N|OcPWQLR:S/T0UGW*YP]5cWfPfXfPfQa*Z:V2T(RfQzQHQ$PfPPPAP8P2P-P,P'P$P!O~O}O{OzOzOxOwOwOvOuOvOuOtOtOsOtOrOsOrOsOrOrOrOrOuOvOyO{O~P!P#P%P&P(P+P+P,P0P1P3P6P;P@PCPGPMPSP[PfPxQ*QHQfR/RiScUUWMX&W(TgR6PVOuOl","width":13.2,"boxes":"#OF'L=+3t/;J19u:%Y=;8C;xGSLJy)","pads":"%(UC%%HR:S)%L>k,pD9M0G~C%:p2:S<c}A}@{Q:SE__D+I,[C%ILX:SLWW>k","padLength":7.51,"fork":[128,null,[0.306,0.362,"PQ<uPN<tP[<wOo<gOH<_MM<8L1;}P0<mh{CJl]Db_z@c[P?PTB=hSZ=XQb=/Mv<@OT<aN5<FJa;aMN<8M.<1Jn;cL-;|MM<8L_<(K|;yMy<AN(<DMd<=NL<KO-<YOJ<_O[<cP.<mPb<xQ@='Q^=.R-=8S+=MT3=dT1=dU`>&WH>NWc>TYt?)[;?K\\$?]]w@/"]]},"alpine-rail":{"map":"alpine-rail","length":2433.129124,"road":"N/NcNPONSpPRbh`qe4hGe\\g\\ecgGesguh<Vj[^PnN,P3OFQ'RZRvWiU|Y}YgZ(ZkYaYfXqWKW^U4V3T/TBSYS<S8S&S#RoRrQxRQPtQ/OwOMO,N7NTNGNINjN]N}O!O)O2O0O5O1O,O0N|O%NnNoNaNXNSNCNEN%N8M[MiM;M8LqLYL?KPKaI/KeC4Dj=(7b9u5t8I5c7M6_6Z886j9E4b>DC[D.K*H{J{J=K@KBKQKkKFK>J}InJ8GmHjFBF3EED8E'D]EIG^FaK&IRM]MjOqQLQaSJS'TkT)UeU7VmVlX/Y3Y`\\,[H^8]E^<^{]H^,\\-[?ZOX5XdRYUaN(ONI-G.DD>^@+;'<o>]<hB{A{F5GbHjK/JeLYL!LxLoLlM)L@L:KVJiJNG8HeCZDw@~?d?S=!?7?9@7DUBeHQG2JuKML`N'N!O6NsOIO?O3OCNkNmN9MnM]L\\LxK[L,K-K.JiJQJVJDJPJ]JXJtJnJuJ~JdJ\\JKIxJ0J<J5JYJ@K1K+KmL7LLM<M,N,McNXNKN{O/O2OYO+NbNcJJMTDDE.?w<5<t8H;):S:t?o=rBHBKCNC|C~CoD.DFD<EdE1FPFrFFGNDeAGAI6e9g:)99:C8T:s6i>+CVEnbKX}g-gXeOg%e>gldTe@bMVeZWScS}T=T&TVT_U%UtUcVuVDWUW+XaWW[k_>_sgGdOfZf)e_fWe8j#`9^HWxHDLK=KAu=b<#?d>dB5DSDwH8G=J*I'K'K!KgL\"LEL|L|MrMWNEN3NVNdNO","width":13.2,"boxes":"\"L3$;#(kS*lN-l\\6r5:vd","pads":"#A#;Y'ihC%)m=>k-$/9M-$/C%","padLength":7.3,"fork":[128,[0.531,0.609,"9`F\"9tEy6}F|;BEK>eDA<[E#BcC-FxAyDWBXI5A?Ly@CK`@aMi@0PE?SQ`?6Q>?>S3>tTf>STi>SUO>DV2>6V^>,VX>-VK>0V0>6V'>8U;>HT2>_SD>pRo>{Q9??OQ?fON?gMk@/Ke@`K7@kJ\"A+H+AZG1ArFYB#E4BHDYBXD`BVD:BaD)Bf"],[0.609,0.726,"L]BKLdBMLVBJL\\BKLhBNLYBKLcBMLXBJLGBFL9BBKzB;K@B,K0B)JDAtIbAeISAaI2AYHkAPHhAPH2ACHdAOHNAJI(AWITAaIeAfJgA}J`A{KrB9KsB9LkBOM2BXMeBeNIBvN\\B{O7C,OWC5NvC$P5CEMNB_N,BoK!B%E;@aGkA:@G?[@)?T?#?@:l>M:e>L"]]},"guilin-river":{"map":"guilin-river","length":2601.828447,"road":"OyOwOrOwOvP\"P0P;PePjQ_QVS?RF]eYcfddCg>gFg0h\"fkgnfgi)dfixZ;SFTkSDS0RIR>QlQiQEQCQ$Q'PoPtPgPkPiPhPtPmQ'PzQDQ?QRQMQiQcR1R(RvReTMTOWZYI\\_bYb(gPd}g*e@g(d\\`F`0W!Y-QKSKOhP]O?OTO-O.O*O(O.O,O4O4O=O=OHOJOXOaOmO~P)P@PCPbP_PvPrQ(Q#QAQ5QiQQRIR$SLR~U\"TVW(V|YLZ$[c]!]2^\\]D]o\\I\\7Z9W#W&TOTiRcS)Q`R\"PjQ4O?P7L|N?IRJtE2Ek@~@!>V<O>e<dB$C1F~J?KqO8OdRcRITNSyTXT5S(S<P-Q5L*N+GrImCaDw?f@R:t8/:68G:C8;;\\:;>l@DBvEcF]IMISKfKPM!LhMkMWNLN5ODNmQ8P!TORmY<Ww_$_IcRf\"dzgqbzd_]C[^UtQNNCI$G~BqC9?2@0<k><>D>fAi@{DZC?G:F'IGHdK+JrLBLHM3MFMaMtMpM|McM`M=M*LRKQKLJ`JXIHIWHKHdGcH!FfG?DvF&AvC4=~>D:k9I:*8D:m8`=R<hAkD1EBGGG1H'GOG1FdE=E3B~C#=;>i7X9l5v7<5(5c5\"4o4k2.906D>W<GFvIZK[M6N3O0P\"PyQaRvS=TkTeV!U[V\"U_T1TIOFQ;GIK!@WBz<:;`=F:7E/BePBQUZj_,aafGd)hM`LbDR5>\\@Y4N8G0y5:4?5v4s62==;ENkJ!P<OEOPOMOUOSO^O]OhOjOpOtOuOvOw","width":13.2,"boxes":"\"nZ$fR2+/3_q7n-9GY<P6","pads":"$!@:S#[A>k1FeD+1Fe;Y59?C%:vh9M:vhD+","padLength":6.5,"fork":[128,[0.282,0.441,"O>B4OGB2OOB0OuB&OkB(PNAvP<AzQ!AiQIA_QIA_RxA<R<AKShA)To@oT?@{Vv@AVt@BWp@-Z2?ZYj?c[W?>\\~?!]3>{]d>q_>>R]u>n`I>=\\;?0[]?=Z9?YXY?{X.@'V5@QV/@RT^@sTa@rS@A3SQA/QxATR)APPTAtOWB-O7B6KuC+MTB_I$CvI7CqFXD[CIEXB|Ee>aG.?BFv:sHNA1F>>VG1G+DMG^D>L;C!N1BPOzB$Q\"AiQlAWQNA^QzASPbAqOQB/"],[0.282,0.441,"R5A0RAA3RKA6RuA@RvAASgAUS^ASU$AuTsAqV{BHVjBCYZC0Y5C%\\AC{\\\"Cr^&DN]8D7^HDX\\LC~\\UD#ZjCOZ5C@XnByU%AuV'B1RyAAShAUQiA&QdA$P}@qPO@eP:@`OW@POV@PN'@.N\\@;KV?ULe?nH2>lHw>{Dt>*Bb=^B4=T=-<V?\\=%>5<i<A<H?)<y@\"=,?\"<xDA=}E^>9F)>BLC?fJ>?:M}@,P'@\\P$@[SJANRPA7TlAoT{AsU8AzUzB.T}AtS{AZ"],null,[0.456,0.537,"MyBqQGBiMUBjI,C9KRC>FAC]C:E/E=Dw>hE~;?Hz?MIg>-J%<BKm>iM!>.Lw<KN`?(O[?AN/=EO2?lOeA3Km@*KI@CK]AdGTCRGiA9G/BeD5G>EED$DGF7B}JUD8HPCMJ{C!MOCjM+C>O:C1PTCNQ-C1R|C)SNC1TQB{V*BwUaBzW=BrXdBt"]]},"outback-rush":{"map":"outback-rush","length":2428.547893,"road":"NmO&O8O4OAO:OTOLOfOhOuP$P$P0P-P4P2P/P0P/P*P7P4PJPnPjRCQ=TDSNVtWmY6[i[>]y]#^.^X\\7]\\Y;XsU_R:Q>IRL[;a?08V6\"7}5(7T4R6}3}5O7Z5P:q6hAdDgHdQaOBT2R+YAVv^&_:aLf\"c%dhbJ\\[_,T9WSNhNTIbFGD|>I@Q<5=+>q<oBbB?FKI<J(NJM=Q#OkQKQNQVQfQTQNQJQ6Q;P}Q-PkPtPRPQP0OlOaNsO1M+NIJMKWF^DpBI<7>(8r:V<O:@AD@,EPGoHMKMJ8J.JIFBGaD>D!B^@lAU@&A,BKAeEVD;GkG|IVJmJ~LHL)M7LmM\\MMMyN!N6NKNMNhN`O\"NtO,O,O2O3O6O9O9O>O=OLOBO`OUP\"P%PLPvP~Q|Q\\RjRLS4S:SNS\\SdT-SuSKS[S6S@S%S$RtRkRgRXR[RHRORBRBR@R<RDRDRQRhReSQS'T;SqUGUTVjX;X?ZXYo\\D[p\\N]6[h\\8ZJY$XXU'V:R>SFQ&PnP7O]OfOEOOOJOKONONOPOOOROVOUOWOWOZOXO]O\\OaObOgOjOnOvOtP$O{P+P(P2P4P9P>P@PJPFP]PRPpPpPyQ.PsQ&PNN`OZI=L!DCCPA:<{@l@vCHN$IeY|V&_bbgaVdfa3_<_3\\=]EZdZpZ{[IZVZOZ&YCYPY&XzZ&Y8\\+\\5^gb+aIevcjb'ch\\6^3X%VtT~RqRFOFP%J\\LzH%GaGlF#IVKALqS]QWVPUpU'UXStSKRdQSQYP+PYOIOaO9O6O'","width":13.2,"boxes":"\"Fi$:K&5s(CF+dX2A63Of9D[","pads":"#Ei:S(!mD+$xK;Y(3u>k3!7C%8vc9M8vcD+","padLength":7.29,"fork":[128,null,[0.433,0.612,"QG@'Qj@0QU@*R&@6Qa@-R!@5Qb@.Qi@/QN@)QL@(Q8@#Q\"?|P~?|PH?oPE?nOy?dOk?`OH?XO5?TN~?ONT?EN[?FMp?5NJ?BM9?)NA?@Mv?7ME?,Nx?MLK>vO4?SL?>sN6?>Ll>}MD?+L|?#Mi?4MC?+P1?iO??VP~?|P&?fQn@1Ps?yR;@;Q\\@,Rd@ER;@;S/@ORt@ISS@YSR@XSx@bT7@iTB@lTu@yT|@{U[A-UrA3VSACVyANW]A_X'AjY%B%YjB8Z'B@"],[0.905,0.968,"NkAxLYBPN]A{Q1A?MhB3JwBzJ~BxSH@jNiAxMBB=KTBjV+@.Rr@vOYAeN9B'QFA:_~>#QQA7OqA^Tg@Lh+<N[G>|c7=Ej:<*g|<QeN<{VJ@'GLCxJmB}bR=RD-DwEfDJJrB|Vh?~P>ATJQC'L&B^MTB8OXAeK]BhI]C>GtClFiD-FkD,EbDK"],null]},"marrakesh-market":{"map":"marrakesh-market","length":4980.025802,"road":"OmOmOmOlOjOgOdO`O]O^O^O]O]O\\OXOHO:O-O$N~NzNwNsNvO5OnPQQ.QZQcQuQbQ\\QfQ{R:RdS:T$T+T1T-S3P3KADX=h<8>[BmG}KNM/MiN#O$R!URWZX|YKY=Y#XkXMWjWHW6W4WaXb[f\\Y[&Y)VZTHR?PvP;P.P)P$P!OzOqOgO]OYOUOSOOOKOGOFOEONOSORO`P?QtTzWcYXYmXpV.R!M!HECYCwENHmKnMcN_O1OAOSO~P^QKR5RiSKTNT{UOV;W&WsXLXkY\"X%W*W1WHW_WeWzX$WaWbXeYwZmZ|Z#X3TjQaPEOsO^OGNiMOK=I8GPF.E@E6EnF>G@I+IkJ2J&IKH>FnE1E2FvH`JCK\\LLLvMCNPOkQ;RlT/U<VfX@XIWLV!TQS@RVR/QhQ7PrPNP'OcOOOGOKONOROSOTOUOUOWO[O^OcOgOjOlOmOmOmOmOmOlOiO_O<NUMpMDM2M.M5L}M!L{LjLOL3L:L:L-L/LsMGN2NxOKOcOkOmOoOvP.PZQBRHS;S+S8S?SKSaTLUiWIX_Y_Y]YAX>V^TdReQOQ3Q+Q*Q)Q/Q@QVQRQfQvR+RBS>U*VxXGY2Y@XkWZV'SZQ_PxPgP_PZPTPPPEP:P2P3P7P>PAP<OwONO<O5O7OBOXOrP.P9P6P2P)P$P\"O~OzOwOsOnOkOgOdOcOdObOcObObOaO_OcOiO{P1PMPlQ5QQQkRDR{S{U/VcWPVVUWTnS~S/R6Q)OYNeN]NZN\\N^N\\N_NoO)ODOZOgOlOm","width":13.2,"boxes":"#SG&R3)13,j:0@$3D,7IV>#HCimE<qIR3O/}W5W","pads":"%6AD+%@y9M11P:S2\"|A}5vRD+6Bv;Y9l(:S<uLC%G%)C%JSU;YL6OC%V.w:SV9QC%","padLength":7.47,"fork":[128,[0.834,0.934,"E8KCENK;F\"K)FhJoH;J>I1J!JHIYK8I?L&I'LeHqMGH]MuHNNMH>NvH1OEH#OnGuP;GhPgG[Q:GLQnG=RKG,S6FuT)F^U)FCV1F'WgE]XnEBZ>D|[<Dd[DDb[-DhZHDyXnEBWeE^VGF!U;F>TBFWSVFlS!F{RAG/QuG;QVGDQ,GQPvGVPVG`P@GfP.GlOoGuOhGwOGH#O@H%O%H-NvH1N]H9NGH@N<HCMrHOMcHTM5HbLqHmLLHyL.I$KnI.KEI;K`I2K.IB"],[0.834,0.934,"Z8LDZ!L;Y7L!XZKjWHKCV;J|U;J\\T3J:SJJ#RgIlR/IZQ]IJQ<I@PqI3PVI*P7I!OyHvO_HnO@HdO'H]N_HQN?HHMvH<M@H,LiGzL'GfK.GMJ*G1HgFkG+FAE^EzCwEPBcE2BmE5CUEGDYE`FZF4GwFVISG\"JaGAK^G[LKGqM\"H#M_H5N*HANKHKNrHWO.H_OPHiOfHpP/H|PBI$PqI3Q,I;QdILR#IVS\"ItSRJ%TcJJUpJnWFKBY?L$[BLj]SMZ_%N3^}N1"]]}};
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
    speed = drivingSpeed(speed, top, tuning.accel, f, b, boosting ? RACE_RULES.boostAccel : 0, spinDrag, offroad, seconds);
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
  const bank = !disabled && !airborne && !racer.bot && bankDriving(course.map,t,speed,racer.drift);
  // The road frame carries both heading and velocity around the bend. Only
  // steering relative to that frame creates lateral tire slip.
  if (bank) yaw = bankYaw(yaw,racer.angle);
  const follow = bank ? 0 : curve * along / clamp(1 - curve * racer.lat, 0.6, 1.4);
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
    const grip = airborne ? 0.4 : racer.spin > 0 ? 3 : motion && !racer.drift ? motion.grip : driftGripFor(blend);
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
