// ShortGame runs this deterministic simulation outside the browser. All sessions use
// the same immutable road samples, but choose a circuit independently per room.
// BEGIN SHARED COURSE DATA
const COURSE = {"length":2116.341041,"road":"YTBdteDYcSdud9Ybwdud2YbTdudxYa6duduYajdtdtYaOdtduYZ6dsdvYZndsdwYZUdsdxYZAdsdzYYsdsd0YYXdsd1YYAdud2YXmdxd1YXKd3d0YWqd/dyYnseGdwYoIeKduYkOeKduYgeeFdwYc0d+d0YZLd2d8YVhdxeIYRxdueWYN2dsenYJtdse6YFQdsfPYAZdsfkX7Adsf0X0/dsf5XuLdsfzXmYdsfjYZ9dtfOYeKdtfCYSndtfIYGsdsfhX57dsgQXrydshQXbtdsiZXJDdsjkWzKdskrWZjdsloV8YdsmSVdCdsmoV+4dsmuWXPdsmmWgtdsmYWmWdsmMWoudsmFWoDdsmHWkUdsmQWdNdsmeWSLdsmtWCTdsm2Vk2dsm2VxKdsmrWNtdsmUWjSdslwWzgdslGW/pdskaXIodsjzXPEdsjUXTXdsjAXVpdsi2XV5dsi0XRXdsi2XJOdsi5XOVdsi6XRJdsi7XSFdsi9XRXdsjDXPCdsjPXLBdsjiXFHdsj8W89dskWWx9dsksWjXdsk5WlWdsk5W50dskvW/2dskjXB7dskbXAtdskgW8UdskyW0cdslOWoVdslvWWmdsmPV9GdsmoVYmdsm2R2VdsmwSpldvmLU9geDlIWjDexjqXt8f6h6YxRhdgQZ/SjQe/bxsk0eIexGl9dsi4ymqdkjl0mudkeb1mKdmblVlIdwaFfjreOZJwh9fGYa4gVgYXq8e8iAWqydvjvU9Qc8lLRbLcbmMK9rYJmuL+XZWmmSAMcll1VU/dakoXDVepjBYLOgQhPZKfiBfvaWPjxeqcK3lNd/fXPmOduixRmxdsfxnmtdsdJwmEdtbPfk/d1Z+pjgeOZFWhyfAYW7gMgNXq6e8htW6aeAjCV+jdOjoUwzcUi8Vghajf9XHSX9bBXOBVzW0XTSU1U/XXVUoUpXaTUoUoXcSUoUoXdXUoUoXdgUoUoXcrUoUoXaxUoUoXlvUoUoXroUoUoXlcUoUoXeeUoUoXWeUoUoXNLUoUoXCTUoUoW1kUoUoWmsUoUoWVmUoUoWDEUoUoWNUUoUoWfbUoUoWuQUoUoW6OUoUoXDzUyU4XLXVrWQXROXyZiXVkaadsXYicPgwXaKdFiYXFjdfjXWfcdpjzWyFdsjuXEbdsjPXV4dsidXmQdtheX1mdwgdYEHd1fjYSDd7e3YfueAedYtaeDeUYp1eAeYX8hd7ekYBjd2euYGadwewYLFdteqYPodueeYUEdxeOYYbd3eBYcueBd3Yg/eOdxYlRecduYpkepdsYwSewdsYxiewdsYq9enduYkteadyYereLd5YYud9eGYSwd0eYYMpdvevYGRdtfGX/gdtfWX4OdxfbXwQd2fTXzRd7fBY6Ld/ewYnOd/euYWwd7fAYG0d3fvX1odyg4XhPduiPXG2dsjpWiAdsk8VrKdsl6UWDdsmjTgydsm6VAvdsnDVXVdpnEVL+dgnEUW4dXnESJ/dOnEMTDbznENYPc2nESsjdQnEUyKdZnEVohdinEV4KdqnDVU0dsm1R3fdumOUofd+lMWdAenjwXssfqiAYtHhIgWZtIiwfFa5ckHeOcd4k9dzao7lTdsZkilPdsZtulKdsZ6QlSdsaLFlpdsahrmHdsa/8mkdsbn/m2dsckBm2dscPvmedsbUGlrdtaaMkcdxZnji5d3Y8PhWd9YWegIeDX0RfYeGYlDfHeCZGYfLd8Y9NfQd2Y0yfMdwYtGe+dtYmIepdwYf0eSd1YaHeBd8YU+d2eCYQVdweHYMKdueI","boxes":"\"yC$Fc&02(]4*n)-/Y/1p1_~3RN5t87t7","pads":",Zz8G,ko>k,|dE16&!:!6&!CW6Gj>k&=b:5&NW9p","map":"palm-cove","ramps":true,"padLength":7.41};

// BEGIN ADVENTURE COURSES
const ADVENTURE_COURSES = {"sky-harbor":{"map":"sky-harbor","length":2531.241442,"road":"OjP?PsQqTzXBZ8_zVIQ)?|8G:T9\\B#P;QiW2VqUZU!T8ShSfSKT=VoX=_^d&d)eZ\\PUaO_O;[;[b^zFo@l878v:K;]BkO[R*U6Y$[t\\6]k\\pZWXKUrT>S{ReR-Q{Q_QGQ?Q;Q5Q6Q8Q:QEQVQ]QaQrQvR#R+RRRXSb]t_lgmhqgchLhPf/bJV.PHP0O>OJOcOgO|P*P-P/P/OqOeOSIwAD5|4F403_3@69<]A4LSNdO-P(P+P.P1P5P8P9P>PVQ,QGT>]k`nkKn)lxolongVfXW_P[O*K|H'C|B?<V:\";/:i@uGeJ*QtU/U:V8ToR@QFKr={;S28.8/O-]*_7A<gI)V#Yo\\gau`a^CYnMdF)A09o9B9~9IA\"B@CbBZ?I>{;f;8<f<r>7>{?6?+ABI2M^aGeYehfVg5c@b$U|Q#PVN|NcN:MyLfJTJ5GvH:HrIDJ]KUKjLYM.M>MZN!NJNVO+O^OrP:PgQKQXTqblcFg2fke~fHiDZ(W(PJPCP.O|","width":13.2,"boxes":"!}v#cM'`I+2=,tR/B*17n44S5zk7-38>z9Xj=&Z","pads":"#?,:S#?,C%({ZD+,Nn;Y7L09M7_\"A}","padLength":7.59,"fork":[128,[0.1295,0.227,"?6Ic7.Lq8kL16-M<HnFPLHEIFYG4XMB7)7SXZdAb?7Ib]YA%PzD0ROCgSPCNN=DuXeB1]\"A1]y@|tu<TtA<]u|<CjC>G`i@B`p@@WMBNVMBeWqBET=C;SECQS.CWSGCQR8CmQ\\C}PMD<RDCjPsD2O6D\\MjE%N^DkL_ECJ-F+IkF4EqGJB}HF"],null]},"coral-reef":{"map":"coral-reef","length":2438.114601,"road":"NQO.OFOkQJSXTYWtZHZl\\P[CYaX{W7UBTcS$O|MFKnH&E6D[B$@\\AWAXD'H+I0LlPSR:SIVag0g`jlm7kQlwkjf-a<UvIQFTD8?g<y=S=UBnF#G~KnMmN,O9O[OaOiOpP\"P'P<PfQAQmRdTBTaVaYx\\0^Tbzdpe!fIdFa_`N\\\"VSUIOWJxIKG\\F\\H7H[K(PATnY(b9dte0f0_]X-QSCN<m;m8T;F?)AZGSK8KmNWPjR3S`VMXSXmX<TsR$NpHWDlCpAZC^ECG5JTLxMUOnQuRdT%UPV^W$X6XSX7X'V_U!TLRWQ;P~P?P\"P&P%P4P\\PoQ:Q{RORkSPT<TUU9V4VjW2WrX`XgY:XlXTXLWqVjVPUHT2SXS'R@QsQmQLQ5Q-Q'PkPcPbPZP[P_PaPkPuPvQ$Q1Q:QEQ\\R\"R+RbRgRdRiRGQkQ\\PrPAP7O}OuOyOzP'PUQ3QrV%]+`9fsesbP^bJ!C1?:?2E6FyJQM6M}NM","width":13.2,"boxes":"!y3$Mm&i*)'`*Ds/|+1gG3/a4U{5hk91,;LF","pads":"%!*9M%!*D+2\\GC%2vA;Y4<#>k4|r>k9K&:S9K&C%","padLength":7.31,"fork":[128,null,[0.371,0.477,"N[AuMmAbNsA{NEApO~B8PhBKW!D0V+CvdCHO`pG8c|HBbAGi^BFIZtE?\\MEnTnCTW}DKO*B#GK@2H/@A46<B;T=b55<R0T;d8k=1;I=`:a=R?Y>OC\"?4C0?7CU??Gh@8Id@cG?@/JZ@wMPA[K;A(M(AQOXB/NNArOcB1QqBfQ!BQSnC:UCCb"]]},"kyoto-bloom":{"map":"kyoto-bloom","length":2492.935754,"road":"ODOTOUOWO[OcOfOrP!P$P/P1P2P3P4P?PEPMQrT[VJ^<dde/fWek`D]AQRI)Gf?S:c<);:@VH\\IsQwWw[._Ke>eYenfHbg_\\]/YMVrVFSuQXP3NSL%J4IfH!G;GCG6GgH`HxJ7L,LxNGP4Q6QaRZS!S2SZT9TqU0V(VxW.WtX\\XxY6YVYgYsZb[-[\"[-[J[6[0ZuYwY%XGVjTxT[RhQ6PcO}O;N|NuN\\N/MfM9L\"JWJ,HBFaD_A68e7~6o2G4Z6(5t9/CWG.P?Q4QEQ~R9R<RARARIRTRrSBT#TGUdWGWmY[\\-]c_Bb5bVbDb&_K^/]>\\N[<[2Z|Z=YrYMY1Y{Z-[W\\V\\.\\7ZRX4WgUeSjS7R=QOQ$PsPQPCP<P4OoNXN1KbG6EQA5:/:J9$9F=G>^B(FLI2J~NfQKQuSmTlTzU7U,S&RONNIOGIDoBRCKCYERIAKdNKRdU8UtX5Ye[s^qgEeUe~fcfLdydn\\?V`TxRBQ.PlP'OZOTOP","width":13.2,"boxes":"\"*I$:]&Jq([&*k:,M'/,B1<V3675\\}7m3:\"&</Z","pads":"#xn9M#xnD+)lKC%*xR;Y1j}>k45&9M9nmC%","padLength":7.48},"dutch-windmills":{"map":"dutch-windmills","length":2539.072024,"road":"NaO,O.O4O;O=O@OBOBOCOAOEOFOHOHOIOJOJOIOTOXOrP6PFP^Q%Q`QrRiV'WVYv[TZ6Z!WkUkTdS=R^TWU#Xj^`_=aJ\\SQ(NtC\":z=v>%G&P3SC`+gSerfWg*fUf&g*cp_`^^\\0YYX=VTSvQOPpN0J]HxFLD5DxE$FKHPIVJhL#LdLpMLM{N:NTODOrOxP3P7P6P7P4P4P3P4P/P-P+P(P&P%P%P\"P#P$P\"P\"P\"P\"P\"P!O~O|OsOnObOROJODO2N~NiNMLVHbG\"?=:M;/:\"?bEqGKKrMSMoNMNgO!O'O-O&N{NsN^N1N)MMLZKiJzHxFwFWDrC7CmC{D<CKC/@e=k>!=+?GCgDgH#J]L)M(NWN|O'OCOJONOQOUOWOYO[O]O]O]O]OZOYOWOQOKOIOEO6O)NtN@M?L|KQK0K4K2KML6LKMgP+RTV-Z5^W_yf~f8e]fIf]e|ecf!]-Y4VBSDPQOwMyLkKkK1I]HcHaH=IXK&KmLxMTMdN/NQN`Nk","width":13.2,"boxes":"\",A$9W'0F(h>,9q-UF/F;2Vg3n85l\\8Y~:Jr<^q","pads":"$\"[;Y(xQD+)(#;Y,Lh:S2um>k9yXD+:&F;Y","padLength":7.62},"giza-sands":{"map":"giza-sands","length":2452.359441,"road":"OpOpOoOpOpOpOpOnOhOdO\\OQOIOJQy=q<b6y778k8B6zAzD^Zn]p^T`L_h[q[7W2SYROP{OjOZOSOQOWOYO\\O_OaOaObOdOdOeOeOgOfOgOhOhOiOiOjOjOkOjOkOkOkOjOkOjOiOjOiOiOhOgOgOcObO]OFN}N`MDJrJ=FiBHA7>Q<k@JA'E?GdH&I$HmGxGWF4EMETEDF7G/GUHfIoJHL0MoNpOWPbQ'Q,Q:Q6Q5Q5Q=Q\\QcR+R|SGSuT[UBUOV+UXT[S_PPLPKCF@AO@@=*;q='<nA\\DuEzH8JmLtMvQ'UTW%[^aJc$e/e>a$_~\\>Z;ZjZ}\\)[Z[@Z(WXV=U-SORSRDQZPxPMO~O#N#MlLVJ#H$EB@$>u>A@)EqGQJPK1H0GEB}BMC:D\"G>IKJGL@M8MJM}NCN^NnO:OmO|PRP}Q;QNQ}R\\RjSOT\\UTVE[4KwIo9.8[9<7s7(<`=kQ1O=O@OSOeOjOmOnOnOoOoOoOoOo","width":13.2,"boxes":"\">x&ns(zK*2T+Iz,{J3Kw5>d7!q9>F;Zx","pads":"\"-|A})vL9M)vLD+'Ls:S3s%C%:3s>k","padLength":7.36,"fork":[125.5,null,[0.468,0.659,"SQDSS@DOS-DKR~DHRhDCRnDDRVD?RnDDRND=S%DIReDBS2DLS$DIS;DNS8DMSHDQS`DVSQDSStD[SRDSSDDPSADOQuD1RUD?O^C`PQCrLiC&LtC(I(B=GkB%DNAFAP@p?^@P;-?d;;?f8??79e?M8<?7<7?v@\"@WAd@tDnALEqA_HVB3I&B<KSBlKIBjN8CCMLC4Q&C}OsCdT@DeS>DNXqElXEEa_(GE_UGQfhIUg3IaiYJHg'I]aTH&_oGX\\jFk\\JFb[OFL"],null,[0.07,0.15,"L|B0MKB9L/A~KuAyN#BDNHBLMaB>L5B!N'BEN(BEM)B2H{ABIPALP^BxR(C79=>UQtC3]zF%70>4Ai@\"A0?v2V=P6/>'7)>56`>.84>E:v>oA%?tB%@'?~?bJDA]KOArFJ@sP`ByRvCHP4BoWYDO\\<E\\]qF\"gFH[m2JEq\"K]q&K^kiIyh5Hr"]]},"rio-carnival":{"map":"rio-carnival","length":2683.110206,"road":"OdOkOvP%PzRVS8V(Z.[W_xaq_h_J\\/VwTrP`IuEjC\\>F<v>*?4DNGyIMM&O8ObPuQMQ_QkQtQsQhQRPsP-OhNcN?NANANSN]NcNnNuNvNxNhNNNAMnM'LpL,JsIJHQF(CgC:@z?x@|A%C<ETF3HbJKK?L$LxMYMiNIOFP-PbQpR`RoSVTEUOVIW\\YGYWZgYBWrVaTOSES7R\\R8Q=P]MhIoI/D`C2B\"@T<9:6:!8|:d??B'I+MPN<R&UCV~X]ZqZ:Z/YJWwW-VHU3SxSbRCPrP0OENON(M}MQM0LvL^L&L$L(LNOXTQYoddeFe`fHfW^hXiN)I*H6D!@v@b?QADAwAT<B8|:*9L9':I<qHXM]MvNaNxO\"O%O(O)O*O+O/O1O1O5OAOTOcP7PrPyQ?Q\\QkQ{R;RFRCR%PTOWNULwL.L#K^MyPIS8VcVEVAT>OfMFJ>FUFEF<GpJ~LEN:PMQHQbR'QkQYQCQ'PtPoPZP4OjO;MfKUJz=S9p:)7j8u:_:UA!NXNlPGPqPwP~P}PkP^PHP%OuOm","width":13.2,"boxes":"\"+2&Q'([K*r`,p4.Bx2@q3kr5\\T9[u;dq>Ah","pads":"\"ya:S(J?C%*aT9M*V-C%3Zf>k;?gD+;?g9M","padLength":6.71,"fork":[128,null,[0.077,0.136,"GvBPJ)C%JLC.H:BXE3AqCrATE=AsF1B)FDB-@e@oC'ABFTB1GpBOF|B;>T@BESAxG^BJHeBc>b@EC!AADvAjE,Ao@#@`@}@tA(@vAI@~D,AYBKA5D$AWHuBgIoB}JuC8MBCtPjDnQ2DyS$EMU'F'VkFXX#F|YEGGZcGo\\)H<\\UHL](H\\]tHv"],null,[0.887,0.961,"Y\"KtXaKiX7KZW8K9VJJ}U5JVS[J$RtIlP)HvOlHnL}G|ITF}L'GbE~F!EVEuIZF~=hCx=!Cg>ZD-?hDH?0D:==Cn<7CV=(Ci=vC{>&D!<jCb;lCM=+Cj=@Co=oCz<CCY<nCd>xD5?3D;9jC!?5D;H}Fn@`D]I7FuX:K[TNJ?WFK>X5KYX:K["]]},"iceland-lights":{"map":"iceland-lights","length":5022.064447,"road":"OyOuOrOkO`OVOIOAO;O6O.NxN]N9MfM[MpM}N+N=NONZN_NqOQQ5TXY}`}bo`v]GZaYBYEZ1[4[y\\&[b[$ZNZ>ZY[m\\w]@\\TZmXmW?VdVfW!WAWPVnUKSeR/Q,PSP,ORNXMEL4K3IhH,EzB}@;?iB+EaHwKTM~PcT&X/^Qb^dBcc`<[RWtV?V*V^WnYd[v][\\DUvL}D)=}:t<)@JEGHMI]IzIlHVF8Br=A9Z8h8[8i9?;:@%E2HrKELdM}NpOpPzR-S:THUVVdX$Y=Z4ZJZTX>VtU0S7Q5O7MRL1K'J!HBE:?Z8,968r9S=zDiI6KYLlMLMmM}N\"MwMkM\\MBM\"LVKzK+J.I4HWHIHjI;I}K!KqLRM/MdN2NTNhNqNuNtNtNpNtNyO#O.O>OQOcOrO{P!P!P!O~O~O}OyOxOqOdOINzN3M4L!J[I$GCDUCsC[D4EDFtHeJZLHN(OKPOQ1Q\\R1RGRmS3SSSdScSDRUQ;O[MoL)J<H)G+F7F.FiGuI8JLK`L_M;MPM:LMJ}IRGNE9CACgIJSl]9d\"egcz]+U*PVOZOdO~P8PFPIPFP@P9P4P0P.P/P3P:PDPRPeP|Q?QqReT/V7X`[s_@`[_p^O]_]q]f\\*Y-UySFQgPrPJP0OaNVL<I%ExD@EY?|9C7P6u6=6d94>]DcEPDGDWF8HVJsM'O/PfQmR.R*Q{QmQ[QFQ4Q$PpPYP9OqOTO?O6O/O$NtN`NIN*MTLhKiJaINH/GXHjJ7L(MeNkO;ONOVO\\OeOmOtOu","width":13.2,"boxes":"\"S9%Qf(01+\\(.Os1kg4lv7@^:LO=xF?gCCuDFI,I\\}L~3NgmRK)UYYXEE","pads":"%/\":S%/\"C%,xz9M.rYC%1~K:S5,<C%5A_;Y9U\"9M<6,:S=hCC%R+#;YR;&A}V3bD+VSg9M","padLength":7.53},"venice-tide":{"map":"venice-tide","length":2463.181594,"road":"O^OcOdOdOdO\\OZOKO%NsNFMqM-LkK/H#G1CBBpF_HlM]OAOOOzOyOxOyO|P4P8P]Q\"Q5QFQ}RKRVS5TiV\"WLYAZu[;]N`GaCc[deaLa\"]8Y;W>ThQzPIP!N`N.N)MyMxN'N*N?NMNSN]NkO!O)O;O=O=O>O8O5O4O4OnPBQLT8UjVeX,XsX]W|WQW^W[Y'\\1\\v`7bF`w`t]ZYjXvV/SDQ4O`M8LFL:KcKKKBK7K!JqJuK-KcKwL/LQLGLGLZK{KXK4JWIrIgI&HzI7IGJ9K<KRL`M=MRMrNDN_NgO&O8O>OGOLOOOOOQOSOROTOSOCO?N{N2MnM&K]IXH^DK?D>L:=:`>M?VCID3C|C!C?C^C\\DWExF0FpFzFUFBE=DAD8C@DjG:H[LmNjO'P2PIPIPLPJPQPTPcP|Q(Q4Q;Q=Q=QIQ.Q(Q!PxPuPuPtQ4QaR-Qc^Ba)gRf4exgQg|_C]ZK{M[MPM0M#MEMNN$N\\NnO8OTOYO_","width":13.2,"boxes":"\"2D$Q1&}()(w0,W2GK4hs9u#;e|","pads":"#A,C%)6#9M)@PA}2&bC%521>k:h99M","padLength":7.39,"fork":[128,[0.335,0.4175,"KRB5L:B2O.B1O{BAO{B4RmB@SbBeStBXU|BoV\\C=W%C2XPCKY]CsY6D$Y)CqYdC[Z-CtZ,CcZECSZiCY[#C[[$C\\ZoCC[^D0\\^Dc[$C}\\'EE^CFA\\TD|]$F<_hG!^}Eb^GE|`!F1`pE2^cDO]PD3_7Cl[{B~XTB_ZPBaW1B7SYB0UYB4StB+"],[0.4465,0.531,"TIC/T2C3T!C8S)CDR?CXQKCgP8C|OGD9N4DCLwDVL4DmK!DhIsDmHrDtHYDkGzDGF<D$FVC}F*C;DdBqDnBlDYB8DDB3DGB4DhB\"EVB5F'BUFmBuGVC6HHCLIGCaJWCjL!D@L?D[L^D:NBDWNTDVO)D*PID+PTCvQNCUR)CKQoC;RJC.RKC-"]]},"mexico-fiesta":{"map":"mexico-fiesta","length":1687.987347,"road":"O!O9ODOHOFO[OTO{OvPMPXQ2Q[R/RzS)T{T\\XVWH].\\8ayaWgUdBeQbRb``Ta!_$_c\\q]\"[6[-Z;ZjZU]1]Abhc'f&eBetd.aI]mW{VNT?RjR<PvQ%O|P1OVOXO<O*NuN6N(LYLZJCJgHXH~G/GCGdDTAT;b5F7B5|57585$6T5>9b9AErHm\\6_Zm:mKohn>ogkbl]_kYrF?<:6D4j3g4M4W6f4M>kJ2N:SfT`UyTHU#QOR,NYNiL\\M'L:N2M~R~RE[[YZd8b-iRf7g&a]^uV|SAM)KKJuI~P1O\\XsYjbAbJg5eGgKd=ef_Ya4Z!Z\\VkVJTJS>R1PdP8N{N{N<NBN[O/PQT*Xo_;fmfuhXk4lri6iOhHf\"ap\\cU3TDRSQ>Q7O*OiLgM+AJA>6d8k4Y5/0%50325q4K8U;4NuS~k,badi\\[\\/TsU\\PtQiOJOhO/O5","width":13.2,"boxes":"\"=+$4a&Q|(SH*b@,m_.n50o_2q+","pads":"\"{{9M\"{{D+&utC%,?s:S-of>k2+}D+","padLength":6.75},"paris-glow":{"map":"paris-glow","length":2530.976001,"road":"OhOiOiOhOcO]O[OROIOGOAOAOFOFOTPNP|R,V[\\>`PgAeCd0`}UHS`QYP7P'P#OyO{O}P!P&P-P.P.P/P/P0P2P1P0P.P)P!OxO_O;O3NaNVNSNMNSNONPNMNNN`NkOyQ[R/T'UGUaVBVZVmVyVpUGU;TvTfU\"U)UoWeXGZB[n[}\\@\\.ZDYaX*UBSWRKQ!PUPQPFPJPKPMPNOzO`NYLAJbIJF6CbCTBaE8H>JpOvR1RSS{UbW'XS[8\\/\\=\\<YrX5V;T.S=S(RBR!QtQeQ=PZPHOVNkNRN'MdM0L}LVMKN+O2QeS\\TOV:V_VMV@U\"SgS0Q;N}N:L:JRJ)IbIUIyJ,JUK~MZNYQHSaS{U0U7U0U/UATkTdT9T:T@TATiUsV*WJY7ZF[_^;a)aLc+bia_a@aA_d_M]#YCWVUIQzO_O+MZMFMIMGMTMQMPM\\M+LNL.G$>r;}8Y9N:)8N>hIxL%Q-Q\\QvRBR~SQS`SySTS?R|RNQqQ]P}POPCP$OpOlOj","width":13.2,"boxes":"\",\"$?@(e}+(i-.\\/C=0],2B`3g95zX8/v:,B<VU","pads":"#\\d>k)SDD+*CL:S2P.9M2P.D+32hA};_g>k","padLength":7.59},"kenya-safari":{"map":"kenya-safari","length":5007.518841,"road":"OmOlOrP1Q$R^UUZD_]csafV;Hp@c?ZDgH;K'M(NGO(OBOKOPOSOUOWOYO\\O`OcOgOiOkOlOkOlOlOlOkOlOlOnOtP\"P5PLPmQBR?TNXa]ucFeqf#_pXPTZRiQrQ;PZOAM,IhF6D*E~P0_BdP]sLq?*BiQp_GbN[]Q[J~H.H:JEL0MwOPQ\"RhU:Xl\\g_I_6\\MXWTHP<M*J!FMB&=%9{9K<1ADFJI{L:MON\"N+MpM@LZKpK/JnK$L,N4QvVW[%^)_T^CZ_V(R7OjNUN6NJO!OuPlQOQ{R5RBRFRCR<R3R+R&R%R'R;R.R*R\"QxQqQjQeQcQbQfQkQzRTTkY!_DdGesdm`hX^NcFQA)>x@>CbHXLENdP*PoQ5QKQ\\QqR*RDR\\RtSHSfT=U.V*V}WZWqWiWGVlV)UIT{U7U#UEUbUgUGTiS{S0RHQOP;NZLMIeH9G<G9G}I'J.JpJ<GABJ<09/8@8]>PI)LtK=GMEeJKU|`YeFf^fuf|ad[tYnWzV!T)QiM~Fd=m9v8x8O8S<<C~G{I2I<I?I~KxOQTKY6[RZ>UlOGJcHUHhJ+KTL_MSN9N|OcPWQLR:S/T0UGW*YP]5cWfPfXfPfQa*Z:V2T(RfQzQHQ$PfPPPAP8P2P-P,P'P$P!O~O}O{OzOzOxOwOwOvOuOvOuOtOtOsOtOrOsOrOsOrOrOrOrOuOvOyO{O~P!P#P%P&P(P+P+P,P0P1P3P6P;P@PCPGPMPSP[PfPxQ*QHQfR/RiScUUWMX&W(TgR6PVOuOl","width":13.2,"boxes":"\"]O%XP'|7+3t,c&.IS14V:P5=]s@f4C;xDk*F>xGkJI<ZL:;MiKQKdXN;","pads":"%(UC%%HR:S)%L>k,pD9M0G~C%:p2:S<c}A}@{Q:SE__D+I,[C%ILX:SLWW>k","padLength":7.51,"fork":[128,null,[0.306,0.362,"PQ<uPN<tP[<wOo<gOH<_MM<8L1;}P0<mh{CJl]Db_z@c[P?PTB=hSZ=XQb=/Mv<@OT<aN5<FJa;aMN<8M.<1Jn;cL-;|MM<8L_<(K|;yMy<AN(<DMd<=NL<KO-<YOJ<_O[<cP.<mPb<xQ@='Q^=.R-=8S+=MT3=dT1=dU`>&WH>NWc>TYt?)[;?K\\$?]]w@/"]]},"alpine-rail":{"map":"alpine-rail","length":2433.129124,"road":"N7NqP?Qqb;dGfng&fVe|h\\Y'R7OYO\\RBSsVvZ!Z\"Z?Y^WiW/U_T3SaSBS(RrR^R5P{P%OKNCNLNQNdO\"O(O0O4O.O+O!NmNbNXNFN.N(M`M4LrLUKiIuICCG9V9S7-62717F777+>AC,J(JIJYKJK_KDK6J0HIH*F\"D`E%DuFzJ&JaN0Q&QqS1TGUCU`V~Y!Y{[c]u^(^B]k[AZ0X_T:OOMjF}@J?L;e=LAxC.GfJNK\"L>LuLlLoL5JqIxH#D0AZ@\"=T?XA#CYGzJAK\\MuNqN|OGO;NqN`MsLvL_KpK)JnJWJFJZJ_JrJyJfJYJ!J:J=JMK3KgL7M-MnMxNWO*O1OIO\"KiK$D&=K<e9V:6>R?4BiCpCyCxD7EAEUFpFcDWAv7q:29m9)9C>DC6]XcWfHfZfRd[dYXlU9T:T-TcU,UhVZW=WTX0^L`bf&fZe^erhC]hUpJv?G>N=U?=D&EFGcIWJdK/L%LnM-McN=NPN[","width":13.2,"boxes":"\"1\"$;#')%(ln*@N,Kk-l\\/H%5/f6r58y^;HZ","pads":"#A#;Y'ihC%)m=>k-$/9M-$/C%","padLength":7.3,"fork":[128,[0.531,0.609,"9`F\"9tEy6}F|;BEK>eDA<[E#BcC-FxAyDWBXI5A?Ly@CK`@aMi@0PE?SQ`?6Q>?>S3>tTf>STi>SUO>DV2>6V^>,VX>-VK>0V0>6V'>8U;>HT2>_SD>pRo>{Q9??OQ?fON?gMk@/Ke@`K7@kJ\"A+H+AZG1ArFYB#E4BHDYBXD`BVD:BaD)Bf"],[0.609,0.726,"L]BKLdBMLVBJL\\BKLhBNLYBKLcBMLXBJLGBFL9BBKzB;K@B,K0B)JDAtIbAeISAaI2AYHkAPHhAPH2ACHdAOHNAJI(AWITAaIeAfJgA}J`A{KrB9KsB9LkBOM2BXMeBeNIBvN\\B{O7C,OWC5NvC$P5CEMNB_N,BoK!B%E;@aGkA:@G?[@)?T?#?@:l>M:e>L"]]},"guilin-river":{"map":"guilin-river","length":2601.828447,"road":"OyOtOvOxP-PUPeQHR{U5[meseng?h(g9fjhBgO[BTzSLR]RLQqQKQ7Q(PqPkPkPhPoP{Q#QDQQQTQiR2RcS(TgYHZ@azf$e=fEf|`k_iX8RiQiP,ODO3O/O(O-O2O5O>OKOOOaO|P*P>P]PmPsQ$Q:QGQ]R5S)SITvW4X(Z8\\m]C^\"]^[lZ[WBTxSkR~QtQ&PgOmMbK>IhE'@[@-<q=hAYCpJ)N<NyRFT'T(TKSKPtPFM.HuFcCs?g:|9i8o9E:x;<@KDYEYI3K:KmLoM[N0NCO!P[QwSrXp]k_}ewf6dCc;[>SpQ=IMD*By?i=;>e>_A/CmDeFiI,JIK1LUM?MKMsMwMaMWM*KiKSJhI\\I)HZGuG%FiEMBQ@.=f9@9Z9w9M=SA?D+G3GZGYG4EVD?C6>79o9=6)5,6,4g2O8T93=tI3JdM6O.PdQ$RnTOT|UmV(TET!PhIUFJA<;==9=ADQQ~V]_1eWdZdn`gC=?]6[245_5646;ZBJLnP*OJOOOTO^OcOjOtOuOv","width":13.2,"boxes":"!f4\"m6#{1&[`(z@..s0|X2e;5]=8lq;Gm=4^","pads":"#S%:S#S%C%2\"qD+2\"q;Y59?C%:vh9M:vhD+","padLength":6.5,"fork":[128,[0.282,0.441,"O>B4OGB2OOB0OuB&OkB(PNAvP<AzQ!AiQIA_QIA_RxA<R<AKShA)To@oT?@{Vv@AVt@BWp@-Z2?ZYj?c[W?>\\~?!]3>{]d>q_>>R]u>n`I>=\\;?0[]?=Z9?YXY?{X.@'V5@QV/@RT^@sTa@rS@A3SQA/QxATR)APPTAtOWB-O7B6KuC+MTB_I$CvI7CqFXD[CIEXB|Ee>aG.?BFv:sHNA1F>>VG1G+DMG^D>L;C!N1BPOzB$Q\"AiQlAWQNA^QzASPbAqOQB/"],[0.282,0.441,"R5A0RAA3RKA6RuA@RvAASgAUS^ASU$AuTsAqV{BHVjBCYZC0Y5C%\\AC{\\\"Cr^&DN]8D7^HDX\\LC~\\UD#ZjCOZ5C@XnByU%AuV'B1RyAAShAUQiA&QdA$P}@qPO@eP:@`OW@POV@PN'@.N\\@;KV?ULe?nH2>lHw>{Dt>*Bb=^B4=T=-<V?\\=%>5<i<A<H?)<y@\"=,?\"<xDA=}E^>9F)>BLC?fJ>?:M}@,P'@\\P$@[SJANRPA7TlAoT{AsU8AzUzB.T}AtS{AZ"],null,[0.456,0.537,"MyBqQGBiMUBjI,C9KRC>FAC]C:E/E=Dw>hE~;?Hz?MIg>-J%<BKm>iM!>.Lw<KN`?(O[?AN/=EO2?lOeA3Km@*KI@CK]AdGTCRGiA9G/BeD5G>EED$DGF7B}JUD8HPCMJ{C!MOCjM+C>O:C1PTCNQ-C1R|C)SNC1TQB{V*BwUaBzW=BrXdBt"]]},"outback-rush":{"map":"outback-rush","length":2428.547893,"road":"NqO3O7O=OPOcOkP\"P-P.P3P0P/P/P6PfQ7QsT\"W#X$[E]7]A^F\\zXpWnRfKhEp<f6>7&6p5C4]7!6Z8QD7EsPFRnUxX__QcHcLdE^DX\\U4MkG9E]?N<X>E>FByHVIvMhPCP|QOQcQNQIQ9Q'PrPjPNOrOVO(MnK0J/Dk>1=59R;*@ZAiGhJXJ.J<F{DHCoA*@UA]B+D{GpH?JdL(LQM$MXM}N&NHNbNmN{O-O3O4O8O=ODOHO\\P+P8PqQeR8R_S?SXS^T(STSES9S\"RmRiR[RLRFRAR=RHRORcS:SxT9U`WsXJZ2\\.\\<\\c[~Y9X0UdRpQNPiOcOOOOOJONOPOPOUOWOWOYO]OaOcOjOtOxP!P*P2P5P>PGPNPYPrP{P~Q&O;M%J;C9@<?Q@pK)QAXkbMbCbB_S]![vZg[:ZFZ:YLY#YWYt\\N`ea@e;c0^d\\WV_SHRPOyKwIMGkFUK9M1RVV7U4U)SFQqQIPBOTOAO3","width":13.2,"boxes":"\"+]$:K%J8&rX(gV+$!2A63[C7eZ9)O;iF","pads":"#Ei:S(!mD+$xK;Y(3u>k3!7C%8vc9M8vcD+","padLength":7.29,"fork":[128,null,[0.433,0.612,"QG@'Qj@0QU@*R&@6Qa@-R!@5Qb@.Qi@/QN@)QL@(Q8@#Q\"?|P~?|PH?oPE?nOy?dOk?`OH?XO5?TN~?ONT?EN[?FMp?5NJ?BM9?)NA?@Mv?7ME?,Nx?MLK>vO4?SL?>sN6?>Ll>}MD?+L|?#Mi?4MC?+P1?iO??VP~?|P&?fQn@1Ps?yR;@;Q\\@,Rd@ER;@;S/@ORt@ISS@YSR@XSx@bT7@iTB@lTu@yT|@{U[A-UrA3VSACVyANW]A_X'AjY%B%YjB8Z'B@"],[0.905,0.968,"NkAxLYBPN]A{Q1A?MhB3JwBzJ~BxSH@jNiAxMBB=KTBjV+@.Rr@vOYAeN9B'QFA:_~>#QQA7OqA^Tg@Lh+<N[G>|c7=Ej:<*g|<QeN<{VJ@'GLCxJmB}bR=RD-DwEfDJJrB|Vh?~P>ATJQC'L&B^MTB8OXAeK]BhI]C>GtClFiD-FkD,EbDK"],null]},"marrakesh-market":{"map":"marrakesh-market","length":4980.025802,"road":"OmOmOmOlOjOgOdO`O]O^O^O]O]O\\OXOHO:O-O$N~NzNwNsNvO5OnPQQ.QZQcQuQbQ\\QfQ{R:RdS:T$T+T1T-S3P3KADX=h<8>[BmG}KNM/MiN#O$R!URWZX|YKY=Y#XkXMWjWHW6W4WaXb[f\\Y[&Y)VZTHR?PvP;P.P)P$P!OzOqOgO]OYOUOSOOOKOGOFOEONOSORO`P?QtTzWcYXYmXpV.R!M!HECYCwENHmKnMcN_O1OAOSO~P^QKR5RiSKTNT{UOV;W&WsXLXkY\"X%W*W1WHW_WeWzX$WaWbXeYwZmZ|Z#X3TjQaPEOsO^OGNiMOK=I8GPF.E@E6EnF>G@I+IkJ2J&IKH>FnE1E2FvH`JCK\\LLLvMCNPOkQ;RlT/U<VfX@XIWLV!TQS@RVR/QhQ7PrPNP'OcOOOGOKONOROSOTOUOUOWO[O^OcOgOjOlOmOmOmOmOmOlOiO_O<NUMpMDM2M.M5L}M!L{LjLOL3L:L:L-L/LsMGN2NxOKOcOkOmOoOvP.PZQBRHS;S+S8S?SKSaTLUiWIX_Y_Y]YAX>V^TdReQOQ3Q+Q*Q)Q/Q@QVQRQfQvR+RBS>U*VxXGY2Y@XkWZV'SZQ_PxPgP_PZPTPPPEP:P2P3P7P>PAP<OwONO<O5O7OBOXOrP.P9P6P2P)P$P\"O~OzOwOsOnOkOgOdOcOdObOcObObOaO_OcOiO{P1PMPlQ5QQQkRDR{S{U/VcWPVVUWTnS~S/R6Q)OYNeN]NZN\\N^N\\N_NoO)ODOZOgOlOm","width":13.2,"boxes":"\"R%%SN(R:+FL/i&1D%3Y>5QJ7IV:8L=4Y?nzC/SF+`I'mL#zN{JUm-Wu0","pads":"%6AD+%@y9M11P:S2\"|A}5vRD+6Bv;Y9l(:S<uLC%G%)C%JSU;YL6OC%V.w:SV9QC%","padLength":7.47,"fork":[128,[0.834,0.934,"E8KCENK;F\"K)FhJoH;J>I1J!JHIYK8I?L&I'LeHqMGH]MuHNNMH>NvH1OEH#OnGuP;GhPgG[Q:GLQnG=RKG,S6FuT)F^U)FCV1F'WgE]XnEBZ>D|[<Dd[DDb[-DhZHDyXnEBWeE^VGF!U;F>TBFWSVFlS!F{RAG/QuG;QVGDQ,GQPvGVPVG`P@GfP.GlOoGuOhGwOGH#O@H%O%H-NvH1N]H9NGH@N<HCMrHOMcHTM5HbLqHmLLHyL.I$KnI.KEI;K`I2K.IB"],[0.834,0.934,"Z8LDZ!L;Y7L!XZKjWHKCV;J|U;J\\T3J:SJJ#RgIlR/IZQ]IJQ<I@PqI3PVI*P7I!OyHvO_HnO@HdO'H]N_HQN?HHMvH<M@H,LiGzL'GfK.GMJ*G1HgFkG+FAE^EzCwEPBcE2BmE5CUEGDYE`FZF4GwFVISG\"JaGAK^G[LKGqM\"H#M_H5N*HANKHKNrHWO.H_OPHiOfHpP/H|PBI$PqI3Q,I;QdILR#IVS\"ItSRJ%TcJJUpJnWFKBY?L$[BLj]SMZ_%N3^}N1"]]},"rainbow-orbit":{"map":"rainbow-orbit","length":2679.273396,"road":"QFPqP@OyOXO9NvNNMxM/KxQJO=L`I4DK>L?.DUEzEZCH>-:4@gE+G\\I(IkEUE<I:KlMVO\"PCQuSwW)PQP6RgUwZ%^w_AZ~Y*X@XQYkZwX_WsX<Y}]wa\\]CZLX}XZY)WqWNX3Z#]Qb.]>Y=WIVfW&Xz[bZRYrYvZjZxY-XnYb[{^([@YVXRX\"WvXlVxU>T<S\\S4R|RrRvQRQ7QiR@R~SqU$VcY4\\w_b\\1YPW_VJU^U5U,UC]J\\jWkTCQkOMLvI@CF:qF;FNENBu=^5b>?DMF>E{C.:Z9K@1DnGbILJVG*HZJpL8M6MxNONzOCOiP4PcQ?N[KkM1N?ODPIQ[S-U8XM]^cR]o[BZ-Y}Z|]`bh]PYGWqWaXg[ocN`X[,YNYu\\[d9okd-\\$X+V+U(T`UHU?T>SnSZS]SpT;U\"V3X+XTW3V;UaU>U1U8U[VD[eYYVkT'Q[OJMMLYT7RDQ#OyNxMrL\\K$HlEVEoHgHlH]H<GaFnE_FjHEI2IJI:H[GDDGBoFOI9K@L{NCOjQHNJLkMONGODP<Q!","width":13.2,"boxes":"\"&h$/I&'!(',*$E+IP-*:.C}0A81Z{3o$5iK7J59fp;zv=Ds","pads":"#=[:S'WQC%/f8:S:X^C%","padLength":6.7}};
// END ADVENTURE COURSES
function circuit(map) {
  if (typeof map === 'string' && Object.hasOwn(ADVENTURE_COURSES, map)) return ADVENTURE_COURSES[map];
  return COURSE;
}
const NEUTRAL = { f: 0, b: 0, s: 0, d: false, i: false, h: false, r: false, l: false };
// END SHARED COURSE DATA

// BEGIN SHARED RACE RULES
// Browser rules are generated from this section. Keep it independent of either track representation.
// Roughly five kilometres per race. Ignore lap counts from older clients.
function courseLaps(map) {
  if (map==='iceland-lights' || map==='kenya-safari' || map==='marrakesh-market') return 1;
  return map==='mexico-fiesta' ? 3 : 2;
}

const RACE_RULES = {
  physicsHz: 60, countdownMs: 3500, finishWindowMs: 10000, loadingMinMs: 3000, loadingTimeoutMs: 15000,
  drawMs: 5100, intermissionMs: 5500,
  maxSpeed: 38, accel: 22, reverseSpeed: 12, brake: 45, coast: 8,
  boostAccel: 60, boostKick: 5, boostSpeed: 16, offroadSpeed: 0.45, overspeed: 16, offroadOverspeed: 48,
  gravity: 38, hopGravity: 40, hopVelocity: 4.8, wallImpact: 3, wallDriftCancel: 12, wallCooldown: 0.25,
  wallRestitution: 0.35, kartRestitution: 0.55, kartRadius: 1.3,
  kartHalfWidth: 0.85, kartHalfLength: 1.33, kartContactHeight: 1.05, bumpImpact: 2, bumpCooldown: 0.3,
  itemCooldown: 0.28, itemDraw: 1.6, itemDrawRecovery: 0.2,
  coinCap: 10, coinSpeed: 0.006, coinKick: 1.1, coinRadius: 2.15, coinRespawn: 6, coinLoss: 3,
  dropLandMs: 450, dropOwnerMs: 1800, dropLifeMs: 6000, dropLimit: 72,
  magnetRadius: 9, magnetTime: 8, shieldTime: 6, shieldGrace: 0.65, pulseRadius: 12, pouchBoost: 0.45,
  mushroomBoost: 1.3, hitProtection: 1.4, spinTime: 1.1, tumbleTime: 1.6,
  padBoost: 1, padCooldown: 0.35, trickBoost: 0.7, trickStrength: 0.8, rampCooldown: 0.6, rampMinSpeed: 6,
  driftMinSpeed: 9.6, driftCancelSpeed: 8, driftSteer: 0.22, driftSpeedFactor: 0.88,
  driftThresholds: [0.9, 1.9, 3.0], turboTimes: [0.55, 0.45, 0.5], turboStrength: [0.72, 0.86, 1],
};
const CLASS_SPEED = { easy: 0.86, normal: 1, hard: 1.14 };
const DIFFICULTY = {
  easy: { aiSpeedFactor: 0.86, aiSkill: 0.55, rubberBand: 0.08 },
  normal: { aiSpeedFactor: 0.94, aiSkill: 0.75, rubberBand: 0.12 },
  hard: { aiSpeedFactor: 1, aiSkill: 0.95, rubberBand: 0.16 },
};
const ONLINE_ITEM_CYCLE = ['mushroom', 'banana', 'green_shell', 'red_shell', 'coin_pouch', 'shield', 'magnet', 'pulse'];
// Three coins per line. Centre of line, lateral offset, then sideways step in metres.
// Coin trails on the inside of actual turns. As for boost pads, store
// metres biased by 128. Leave room for lap-specific gates and landing zones.
const APEX_ROWS = {
  'rainbow-orbit': [[.073,123],[.124,131],[.177,128],[.245,133],[.302,125],[.354,123],[.417,128],[.491,133],[.569,123],[.631,128],[.699,131],[.754,133],[.795,123],[.869,125],[.904,128]],
  'kyoto-bloom': [[.075,123],[.132,125],[.174,123],[.249,133],[.339,125],[.396,123],[.495,133],[.570,133],[.618,123],[.660,123],[.843,125],[.921,123]],
  'dutch-windmills': [[.090,133],[.264,128],[.357,128],[.411,133],[.453,133],[.516,133],[.597,123],[.657,123],[.711,133],[.753,133],[.855,128],[.903,133],[.945,131]],
  'rio-carnival': [[.069,133],[.174,123],[.216,123],[.261,125],[.303,133],[.381,133],[.546,128],[.591,125],[.633,125],[.675,123],[.723,133],[.771,133],[.816,133],[.858,133],[.924,123]],
  'iceland-lights': [[.075,123],[.120,123],[.195,123],[.273,123],[.345,123],[.405,133],[.424,133],[.469,123],[.496,133],[.540,123],[.609,123],[.663,123],[.717,123],[.801,123],[.861,123],[.942,133]],
  'mexico-fiesta': [[.087,123],[.141,133],[.222,131],[.264,123],[.324,123],[.390,133],[.441,123],[.510,123],[.576,123],[.648,133],[.798,128],[.852,133],[.909,123]],
  'paris-glow': [[.078,125],[.132,123],[.183,125],[.225,123],[.276,131],[.318,133],[.366,131],[.432,123],[.570,128],[.618,123],[.702,128],[.765,125],[.807,123],[.855,131],[.897,123],[.945,128]],
  'kenya-safari': [[.084,133],[.144,133],[.204,123],[.246,133],[.408,125],[.510,123],[.561,133],[.606,133],[.657,133],[.723,123],[.786,133],[.852,133],[.897,133],[.942,123]],
  'guilin-river': [[.087,133],[.147,123],[.228,133],[.303,123],[.363,133],[.405,133],[.489,133],[.543,133],[.597,133],[.702,123],[.747,133],[.789,133],[.894,133]],
  'outback-rush': [[.072,123],[.132,123],[.189,123],[.237,133],[.297,133],[.342,125],[.393,123],[.570,123],[.612,123],[.654,131],[.783,131],[.858,123],[.921,123]],
  'marrakesh-market': [[.093,133],[.147,123],[.213,133],[.255,123],[.303,125],[.363,133],[.444,131],[.486,133],[.555,133],[.621,123],[.666,123],[.732,133],[.774,133],[.816,133],[.858,133],[.900,131],[.945,128]],
};

function coinLayout(map) {
  const rows = APEX_ROWS[map];
  const lines = rows ? rows.map(([t,x])=>[t,x-128,Math.sign(x-128)]) : map === 'sky-harbor'
    ? [[.088,3,1],[.088,-5,0],[.143,0,-1],[.182,-3,0],[.215,2,1],[.261,1,-1],[.323,-4,1],[.323,5,1],
       [.376,5,0],[.376,-5,0],[.433,-3,1],[.493,0,0],[.567,-3,0],[.594,2,1],[.622,1,-1],
       [.695,-4,1],[.695,5,1],[.767,3,0],[.767,-6,0],[.837,-2,-1],[.837,6,0],[.929,0,0]]
    : map === 'coral-reef'
    ? [[.068,5,0],[.068,-5,0],[.117,-3,0],[.117,6,0],[.153,-3,0],[.218,2,1],[.267,4,0],[.267,-5,0],
       [.301,4,0],[.357,0,0],[.397,-4,0],[.397,5,0],[.436,-4,0],[.502,1,1],[.555,3,0],[.609,-4,1],
       [.688,0,-1],[.736,4,0],[.736,-5,0],[.793,0,0],[.861,-3,-1],[.861,6,0],[.942,2,1]]
    : [[.065,0,0],[.121,-4,1],[.121,5,1],[.177,3,1],[.177,-6,1],[.213,0,0],[.302,-3,-1],[.302,6,-1],
       [.364,3,1],[.409,0,-1],[.467,-3,0],[.467,6,0],[.528,4,0],[.597,-3,-1],[.636,0,0],[.704,3,1],
       [.774,-4,0],[.774,5,0],[.838,0,-1],[.865,4,0],[.865,-5,0],[.943,0,0]];
  for (const fork of [FORKS[map], EXTRA_FORKS[map]]) if (fork) {
    const [start, end] = fork;
    // Reachable coin trails lead into both lanes, away from the divider.
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i][0] > start - .025 && lines[i][0] < end + .012) lines.splice(i, 1);
    }
    for (const side of [-1, 1]) {
      for (const u of [-.07, .26, .62, .88]) {
        lines.push([start + (end - start) * u, side * 7, u < .5 ? side : -side]);
      }
    }
  }
  const islands=ROAD_ISLANDS[map];
  if (islands) for (const t of islands.centers) {
    for (let i=lines.length-1;i>=0;i--) if (Math.abs(lines[i][0]-t)<.012) lines.splice(i,1);
    const lane=Math.round(islands.radius+4.5);
    lines.push([t,-lane,0],[t,lane,0]);
  }
  const coins = [];
  for (const [mid, offset, step] of [[.021,-4.5,0],[.021,4.5,0],[.037,0,0],...lines,[.969,-4.5,0],[.969,4.5,0]]) {
    for (let i = -1; i <= 1; i++) {
      coins.push({ t: mid + i * .0036, lat: offset + i * step });
    }
  }
  return coins.sort((a, b) => a.t - b.t);
}

function nearbyCoinIds(layout, t, lat, length, clearance, magnetTimer, ids = [], map) {
  ids.length = 0;
  const radius = magnetTimer > 0 ? RACE_RULES.magnetRadius : RACE_RULES.coinRadius;
  if (clearance > radius) return ids;
  // Search the short arc around the kart. The arc may cross the finish line.
  const start = t - radius / length;
  const firstT = start - Math.floor(start);
  let lo = 0, hi = layout.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (layout[mid].t < firstT) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < lo + layout.length; i++) {
    const id = i % layout.length;
    const coin = layout[id];
    const dx = (coin.t + (i >= layout.length ? 1 : 0) - firstT) * length - radius;
    if (dx > radius) break;
    const dy = coin.lat - lat;
    if (dx * dx + dy * dy + clearance * clearance <= radius * radius && !separated(map,t,lat,coin.lat)) ids.push(id);
  }
  return ids;
}

// Scatter in track coordinates so every landing stays inside the road, even
// at a wall, a lap seam or a flying section. Only the landing is networked.
function scatterCoins(drops, owner, amount, elapsed, at, lateral, length, map) {
  const born = Math.round(elapsed);
  const center = Math.max(-7.5, Math.min(7.5, lateral));
  for (let i = 0; i < amount; i++) {
    const side = i - (amount - 1) / 2;
    const distance = at - 4.2 + 2 * Math.abs(side);
    const lane = forkLimits(map,(distance/length)%1,lateral,1);
    const x = center + side * 3.2;
    // Nonnegative ids belong to fixed coins, -1 to the pouch. A driver
    // cannot be hit twice on one tick, so the timestamp and seat are unique.
    const id = -2 - born * 32 - owner * 3 - i;
    drops.push({ id, owner, born,
      at: Math.round((distance - Math.floor(distance / length) * length) * 100) / 100,
      lat: Math.round((lane ? Math.max(lane[0]+1,Math.min(lane[1]-1,x)) : x) * 100) / 100 });
  }
  if (drops.length > RACE_RULES.dropLimit) drops.splice(0, drops.length - RACE_RULES.dropLimit);
}

function expireDrops(drops, elapsed) {
  let n = 0;
  while (n < drops.length && elapsed - drops[n].born >= RACE_RULES.dropLifeMs) n++;
  if (n) drops.splice(0, n);
}

function dropAvailable(coin, seat, elapsed) {
  const age = elapsed - coin.born;
  const delay = seat === coin.owner ? RACE_RULES.dropOwnerMs : RACE_RULES.dropLandMs;
  return age >= delay && age < RACE_RULES.dropLifeMs;
}

// Remove each claimed coin immediately, including at the ten-coin cap.
function claimDrops(drops, seat, elapsed, at, lat, length, clearance, magnetTimer, ids, map) {
  ids.length = 0;
  const radius = magnetTimer > 0 ? RACE_RULES.magnetRadius : RACE_RULES.coinRadius;
  for (let i = drops.length - 1; i >= 0; i--) {
    const coin = drops[i];
    if (!dropAvailable(coin, seat, elapsed)) continue;
    const delta = coin.at - at;
    const dx = delta - Math.round(delta / length) * length, dy = coin.lat - lat;
    if (dx * dx + dy * dy + clearance * clearance > radius * radius || separated(map,(at/length)%1,lat,coin.lat)) continue;
    ids.push(coin.id);
    drops.splice(i, 1);
  }
}

function coinLane(layout, ready, elapsed, length, at, lateral, lane, range, drops, seat) {
  let choice = Infinity, aim = lane;
  const count = layout.length + (drops?.length ?? 0);
  for (let i = 0; i < count; i++) {
    const drop = i >= layout.length ? drops[i - layout.length] : null;
    if (drop ? !dropAvailable(drop, seat, elapsed) : ready[i] > elapsed) continue;
    const lat = (drop ?? layout[i]).lat;
    const delta = (drop ? drop.at : layout[i].t * length) - at;
    const ahead = delta - Math.round(delta / length) * length;
    if (ahead < 0 || ahead > range || Math.abs(lat - lateral) > 2 + ahead * 0.16) continue;
    const score = Math.abs(lat - lane) + Math.abs(lat - lateral) + ahead * 0.25;
    if (score < choice) { choice = score; aim = lat; }
  }
  return aim;
}

const RACER_STATS = [
  { speed: 3, accel: 3, handling: 3, weight: 3 },
  { speed: 3, accel: 4, handling: 3, weight: 2 },
  { speed: 2, accel: 4, handling: 5, weight: 2 },
  { speed: 2, accel: 5, handling: 4, weight: 1 },
  { speed: 5, accel: 1, handling: 2, weight: 5 },
  { speed: 4, accel: 2, handling: 2, weight: 4 },
  { speed: 3, accel: 3, handling: 4, weight: 2 },
  { speed: 2, accel: 4, handling: 4, weight: 1 },
];
// Forward start as a fraction of the circuit, half-width and rise in meters.
// For each optional feature a character per stage: "-" absent, "+" active,
// "L"/"R" active on a particular side. A missing pattern means always on.
const WORLD_RAMPS = {
  'palm-cove': [[.806,4.5,1.6,"-++",122.5],[.244,9,1.48],[.5415,9,1.61],[.667,9,1.74]],
  'sky-harbor': [[.366,3.8,1.61,null,122.4],[.6135,5,1.74],[.83,3.8,1.35,null,122.4]],
  'coral-reef': [[.247,3.8,1.61,null,122.4],[.614,5,1.74],[.894,3.8,1.35,null,122.4]],
  'kyoto-bloom': [[.0485,3.8,1.74,null,133.6],[.2095,5,1.35],[.529,3.8,1.48,null,133.6]],
  'dutch-windmills': [[.0715,3.8,1.74,null,133.6],[.47,5,1.35],[.7315,3.8,1.48,null,133.6]],
  'giza-sands': [[.254,3.8,1.61,null,122.4],[.825,5,1.74],[.707,3.8,1.35,null,122.4]],
  'rio-carnival': [[.365,3.8,1.35,null,133.6],[.548,5,1.48],[.715,3.8,1.61,null,122.4]],
  'iceland-lights': [[.198,3.8,1.61,null,122.4],[.3685,5,1.74],[.492,3.8,1.35,null,122.4],[.913,3.8,1.48,null,133.6]],
  'venice-tide': [[.23,3.8,1.74,null,133.6],[.5875,5,1.35],[.861,3.8,1.48,null,133.6]],
  'mexico-fiesta': [[.2515,3.8,1.48,null,133.6],[.5275,5,1.61]],
  'paris-glow': [[.123,3.8,1.61,null,122.4],[.6885,5,1.74],[.8235,3.8,1.35,null,122.4]],
  'kenya-safari': [[.096,3.8,1.35,null,122.4],[.2895,5,1.48],[.493,3.8,1.61,null,133.6],[.734,3.8,1.74,null,122.4]],
  'alpine-rail': [[.35,5,1.6,"-++"],[.0505,3.8,1.74,null,133.6],[.2905,3.8,1.35,null,122.4],[.4805,3.8,1.48,null,122.4]],
  'guilin-river': [[.637,7,1.6,"-++"],[.113,3.8,1.35,null,133.6],[.8185,5,1.48],[.9645,3.8,1.61,null,122.4]],
  'outback-rush': [[.289,9,1.8,"-++"],[.0475,3.8,1.35,null,122.4],[.1685,5,1.48]],
  'marrakesh-market': [[.3075,3.8,1.35,null,122.4],[.4015,5,1.48],[.564,3.8,1.61,null,122.4],[.819,3.8,1.74,null,133.6]],
  'rainbow-orbit': [[.118,5,1.48],[.358,3.8,1.61,"+-+",133.6],[.358,3.8,1.61,"-+-",122.4],[.45,4.6,1.74],[.562,3.8,1.35,null,122.4],[.965,5,1.48]],
};
function activeAt(pattern, stage = 1) { return !pattern || pattern[stage-1] !== '-'; }
const RAMP_SAMPLES = 2000;
const ITEM_ROW = { count:7, spacing:2.8, radius:2.35 };
function boxLane(i) { return (i - (ITEM_ROW.count-1)*.5)*ITEM_ROW.spacing; }
// ShortGame literal constants use unsigned offsets, biased by 128 like the pads.
const ZONES = {
  glides: [[.294,.34],[.434,.482],[.875,.965]],
  rings: [[0.25, 125], [0.5, 131], [0.75, 128]],
  water: [[.046,.094],[.5,.536]],
  dive: [.094,.5],
  channels: [[.349,.371],[.477,.5]],
  currents: [[.055,.078,125], [0.275, 0.305, 132], [.314,.329,124], [.509,.528,131]],
};
// The second flight changes from a slalom to a sweeping line. Underwater
// currents reverse, then split wider. The approach sections stay familiar.
function zoneLane(start, offset, stage) {
  if (!(stage > 1)) return offset;
  if (start === ZONES.glides[1][0]) {
    return stage === 2 ? (offset ? -Math.sign(offset)*4 : 3) : offset < 0 ? -6 : offset > 0 ? 0 : 6;
  }
  if (ZONES.currents.some(([a]) => a === start && a > ZONES.dive[0] && a < ZONES.dive[1])) return stage === 2 ? -offset : Math.sign(offset)*6;
  return offset;
}
// Each sector follows the race clock. Clients and bots can sample the same
// lane in the future without sending animated transforms in room snapshots.
const WORLD_EVENTS = {
  'kyoto-bloom': ['gate', 'bridge', 'gate'],
  'dutch-windmills': ['wind', 'gate', 'wind'],
  'giza-sands': ['sand', 'rock', 'sand'],
  'rio-carnival': ['beat', 'gate', 'beat'],
  'iceland-lights': ['ice', 'geyser', 'ice'],
  'venice-tide': ['bridge', 'tide', 'bridge'],
  'mexico-fiesta': ['cart', 'beat', 'gate'],
  'paris-glow': ['signal', 'gate', 'signal'],
  'kenya-safari': ['herd', 'sand', 'herd'],
  'alpine-rail': ['rail', 'ice', 'rail'],
  'guilin-river': ['tide', 'bridge', 'gate'],
  'outback-rush': ['rock', 'wind', 'rock'],
  'marrakesh-market': ['cart', 'signal', 'cart'],
};
// Place the three permanent sectors around the actual turns. The second
// array is a short sequence which can change while the sector is clear.
const SECTORS = {
  'alpine-rail': [[.13,.39,.908], [[.777,'ski','LRL'],[.812,'ski','RLR'],[.847,'ski','-RL'],[.879,'ski','--R']]],
  'kyoto-bloom': [[.152,.442,.857], [[.705,'chicane','-LR'],[.751,'chicane','-RL'],[.799,'gate','--+']]],
  'dutch-windmills': [[.146,.428,.79], [[.312,'wind','-++'],[.58,'wind','--+']]],
  'rio-carnival': [[.213,.344,.823], [[.402,'beat','+LR'],[.426,'beat','-RR'],[.452,'beat','-LL'],[.474,'beat','--R']]],
  'iceland-lights': [[.151,.424,.83], [[.287,'geyser','L--'],[.34,'geyser','R--']]],
  'mexico-fiesta': [[.209,.493,.866], [[.704,'cart','-++'],[.739,'chicane','-RL'],[.781,'cart','--+']]],
  'paris-glow': [[.237,.412,.79], [[.455,'chicane','-LR'],[.493,'chicane','--L'],[.535,'chicane','-RR']]],
  'kenya-safari': [[.158,.535,.753], [[.196,'herd','+--'],[.226,'herd','+--']]],
  'guilin-river': [[.16,.736,.854], [[.66,'tide','--+']]],
  'outback-rush': [[.223,.795,.848], []],
  'marrakesh-market': [[.126,.342,.786], [[.16,'chicane','R--'],[.196,'cart','+--'],[.238,'chicane','L--']]],
};
const PISTE = [.756,.896];

// Piecewise smooth half-widths in metres. Each run joins a normal road
// with a flat tangent. Junctions, water and launch lips keep their own mesh.
const ROAD_WIDTHS = {
  'dutch-windmills': [
    [.148,12,.162,17,.179,24,.19,19,.202,24,.215,18,.229,22,.249,14,.269,12],
    [.476,12,.516,10,.558,12], [.864,12,.891,16,.93,12],
  ],
  'kenya-safari': [[.17,12,.193,16,.207,15,.237,12]],
  'sky-harbor': [[.236,12,.259,17,.282,12]],
  'coral-reef': [[.647,12,.68,16,.717,11,.746,12]],
  'giza-sands': [[.271,12,.294,16,.306,16,.333,12]],
  'kyoto-bloom': [[.205,12,.242,10,.277,16,.296,16,.325,12]],
  'guilin-river': [[.053,12,.084,16,.119,12]],
  'outback-rush': [[.022,12,.049,16,.079,12]],
  'paris-glow': [[.643,12,.665,17,.68,17,.722,10,.764,12]],
  'rio-carnival': [[.255,12,.283,15,.31,12]],
};
// A circular median has a world-space radius and a half-span in lap units.
// Shared by the model, collision edges, both maps and steering helpers.
const ROAD_ISLANDS = {
  'dutch-windmills': { centers:[.179,.202,.229], radius:8.25, span:.00325 },
  'kyoto-bloom': { centers:[.288], radius:4.2, span:.001685 },
  'paris-glow': { centers:[.669], radius:4.5, span:.001778 },
  'giza-sands': { centers:[.3], radius:3.9, span:.00159 },
};
function roadHalf(map,t) {
  const rows = ROAD_WIDTHS[map];
  if (rows) for (const row of rows) {
    if (t<row[0] || t>row[row.length-2]) continue;
    for (let i=2;i<row.length;i+=2) if(t<=row[i]) {
      const u=(t-row[i-2])/(row[i]-row[i-2]);
      return row[i-1]+(row[i+1]-row[i-1])*u*u*(3-2*u);
    }
  }
  return 12;
}

// Distances are fractions of the original centreline so both roads share a
// lap counter. The last field moves the old events clear of the junctions.
// Encode signed offsets as positive literals for the room module validator.
const FORKS = {
  'kenya-safari': [.306,.362,128],
  'marrakesh-market': [.834,.934,128],
  'sky-harbor': [0.102,0.227,128],
  'guilin-river': [0.282,0.441,128],
  'outback-rush': [0.433,0.612,128],
  'coral-reef': [0.371,0.477,128],
  'rio-carnival': [0.077,0.136,128],
  'venice-tide': [.335, .531, 128, [.18, .651, .759]],
  'alpine-rail': [.531, .726, 128],
  'giza-sands': [.468, .659, 125.5, [.18, .41, .767]],
};
const EXTRA_FORKS = {
  'giza-sands': [.07,.15,125.5],
  'guilin-river': [.456,.537,128],
  'outback-rush': [.905,.968,128],
  'rio-carnival': [.887,.961,128],
};
function forkAt(map,t) {
  const extra = EXTRA_FORKS[map];
  const main = FORKS[map];
  // Include the approach to a second fork, even when it precedes the main one.
  return extra && (extra[0]<main[0] ? t<=extra[1] : t>main[1]) ? extra : main;
}
function eventCenters(map) { return FORKS[map]?.[3] ?? SECTORS[map][0]; }

// Signed inside edge of a drift spreading from one shoulder. Rendering,
// tyre contact and the approach line must agree even as the tide pulses.
function bankEdge(map,i,u) {
  const side = i===2 || map==='alpine-rail' ? -1 : 1;
  const k = 1-u*u;
  return side*(13.2-k*k*(10.8+.9*Math.sin(9*u+i)+.45*Math.sin(19*u)));
}

// A whole field sees the same change. Finish the previous passage before
// lowering a gate, even for backmarkers or a kart reversing out of a fork.
function nextCourseStage(map, current, racers, length) {
  const fork = FORKS[map], links = SECTORS[map]?.[1], ramps = WORLD_RAMPS[map]?.filter(r=>r[3]);
  const zone = map === 'sky-harbor' ? ZONES.glides[1] : map === 'coral-reef' ? ZONES.dive : fork;
  const start = Math.min(zone?.[0] ?? 1, fork?.[0] ?? 1, links?.[0]?.[0] ?? 1, ramps?.[0]?.[0] ?? 1);
  const end = Math.max(zone?.[1] ?? 0, links?.[links.length-1]?.[0] ?? 0, ramps?.[ramps.length-1]?.[0] ?? 0);
  let lap = 1;
  for (const k of racers) {
    if (k.abandoned) continue;
    const t = length ? (k.at / length) % 1 : k.trackT;
    if (t > start - .055 && t < end + .04) return current;
    lap = Math.max(lap, k.lap);
  }
  return 1 + (lap - 1) % 3;
}
// Normalized distances on the branches. The arcade is a level quay shared
// by both routes. Keep the wall, water and AI transitions at the same edges.
const QUAY = [.42,.57];
const GIZA_GATES = [.212,.793];
function tombGate(i, elapsed, stage) {
  const x = (i === 0) === (stage !== 3) ? -10.4 : -5.9;
  const drop = stage === 1 && i ? 0 : Math.min(1, Math.max(0,
    .6 + 1.65 * Math.cos(elapsed * (stage===3 ? .0014 : .0011) + i*Math.PI)));
  return {x,drop,shut:drop>.68};
}
function forkLane(map, t, lat, seat, stage, elapsed=0, length=0, speed=0) {
  const islands = ROAD_ISLANDS[map];
  if (islands && t>islands.centers[0]-.04 && t<islands.centers[islands.centers.length-1]+.016) {
    // Commit before the nose of the first bed. A displaced driver can
    // take the other side at either of the two open crossovers.
    const right = t<islands.centers[0]-.017 ? seat%2 : lat>=0;
    return (right ? 1 : -1)*Math.min(islands.radius+5.25,roadHalf(map,t)-3);
  }
  const f = forkAt(map,t);
  if (!f || t < f[0] - .034 || t >= f[1]) return null;
  if (map === 'alpine-rail' && stage > 1) return stage === 2 ? 7 : -7;
  const u = (t - f[0]) / (f[1] - f[0]);
  if (f === EXTRA_FORKS[map]) {
    // After a short merge, keep the current side rather than cutting across traffic.
    return (u<0 && (f[0]<FORKS[map][0] || f[0]-FORKS[map][1]>.034) ? seat%2 : lat>=f[2]-128) ? 7 : -7;
  }
  const chase = stage > 1 && seat % 3;
  let side = t < f[0] ? (chase ? forkBonus(map,stage,0) : seat%2 ? 1 : -1) : lat < f[2]-128 ? -1 : 1;
  if (map === 'venice-tide' && chase && u <= QUAY[1]) {
    const exit = forkBonus(map,stage,1);
    if (u>=QUAY[0]) side=exit;
    else if (u>.34 && side!==exit) return side*3.6;
  }
  if (map === 'giza-sands' && side < 0) {
    for (let i=0; i<GIZA_GATES.length; i++) {
      const d = GIZA_GATES[i]-u;
      if (d < -.009 || d > .14) continue;
      const gate = tombGate(i,elapsed+Math.max(0,d)*(f[1]-f[0])*length*1000/Math.max(speed,15),stage);
      if (gate.shut) return gate.x < -8 ? -6 : -10;
    }
  }
  for (const [p,x,flow] of FORK_PADS[map]) {
    if (Math.sign(x-128) === side && p > u-.012 && p < u+.15 && (flow || litForkPad(map,x-128,stage,p))) return x-128;
  }
  return side*7;
}
// Signed inside limits for the current lane. Retain the previous side on
// collision so a sideways hit cannot move a kart through the median.
function forkLimits(map, t, lat, stage) {
  const beds=ROAD_ISLANDS[map];
  if (beds) for (const center of beds.centers) {
    const u=(t-center)/beds.span;
    if (Math.abs(u)>=1) continue;
    const r=beds.radius*Math.sqrt(1-u*u), outer=roadHalf(map,t)+1.2;
    return lat<0 ? [-outer,-r] : [r,outer];
  }
  const f = forkAt(map,t);
  if (!f || t < f[0] - .02 || t > f[1] + .02) return null;
  let d = Math.min(t - f[0], f[1] - t);
  if (map === 'alpine-rail' && stage > 1) {
    const boundary = -13.2 + 14.4 * Math.min(1, 1 + d / .02);
    return stage === 2 ? [boundary,13.2] : [-13.2,-boundary];
  }
  if (d < 0) return null;
  if (map === 'venice-tide') {
    const span=f[1]-f[0], offset=t-f[0];
    d=Math.min(d,Math.max(QUAY[0]*span-offset,offset-QUAY[1]*span));
    if (d<=0) return [-13.2,13.2];
  }
  const gap = Math.min(1,d * 100) * (map === 'venice-tide' ? .9 : 1.2);
  const pinch = map === 'giza-sands' ? Math.max(0,1-Math.abs(t-.575)/.036)*1.8 : 0;
  const mid = f[2]-128;
  return lat < mid ? [-13.2 + pinch, mid - gap] : [mid + gap, 13.2];
}
function separated(map,t,x,y) {
  const lane=forkLimits(map,t,x,1);
  return lane && (y<lane[0] || y>lane[1]);
}
function closedCoin(coin, stage, map = 'alpine-rail') {
  if (map !== 'alpine-rail' || !(stage > 1)) return false;
  const f = FORKS['alpine-rail'];
  return coin.t >= f[0]-.02 && coin.t <= f[1]+.02 && (stage === 2 ? coin.lat < 0 : coin.lat > 0);
}

// The exposed detours have longer acceleration zones to reward holding
// a clean line. Short routes have ordinary pads that rotate with the lap.
const FORK_PADS = {
  'kenya-safari': [[.32,121,1.6],[.68,135]],
  'marrakesh-market': [[.26,121,1.3],[.71,135,1.3]],
  'sky-harbor': [[.28,135],[.6,121,1.32]],
  'guilin-river': [[.22,121],[.55,135,1.4],[.79,121]],
  'outback-rush': [[.2,135,1.45],[.54,121],[.74,135]],
  'coral-reef': [[.32,135,1.4],[.67,121]],
  'rio-carnival': [[.32,121],[.64,135,1.1]],
  'venice-tide': [[.135,121],[.23,133],[.265,119,2.6],[.603,134,2.4],[.68,137],[.74,121],[.873,133]],
  'alpine-rail': [[.37,135,2.1],[.623,137,2.1],[.78,121]],
  'giza-sands': [[.078,133,2.5],[.30,119],[.337,136,2.6],[.57,134]],
};
function forkBonus(map, stage, u) {
  return (map === 'venice-tide' && u>.5 ? -1 : 1) * (stage === 2 ? 1 : -1);
}
function litForkPad(map, x, stage, u) {
  return !(stage > 1) || Math.sign(x) === forkBonus(map,stage,u);
}
function forkMotion(map, t, lat, stage, elapsed) {
  const f = forkAt(map,t);
  if (!f || t < f[0] || t > f[1]) return null;
  const u = (t - f[0]) / (f[1] - f[0]);
  const water = map === 'venice-tide' && lat > 0 && (u<QUAY[0] || u>QUAY[1]);
  const snow = map === 'alpine-rail' && stage === 3 && lat < 0;
  if (map === 'giza-sands' && f === FORKS[map] && lat < -2.5) {
    for (let i=0; i<GIZA_GATES.length; i++) {
      if (Math.abs(u-GIZA_GATES[i])>.006) continue;
      const gate=tombGate(i,elapsed,stage);
      if (gate.shut && Math.abs(lat-gate.x)<2.25)
        return {kind:'fork',grip:13,steer:1,speed:.68,drag:105,impact:true,push:gate.x < -8 ? 42 : -42,ground:true};
    }
  }
  const pad = f === FORKS[map] && FORK_PADS[map].find(([p,x,flow]) => Math.abs(u-p) < .012 && Math.abs(lat-(x-128)) < 2.45 && (flow || litForkPad(map,x-128,stage,p)));
  const speed = water ? (u>QUAY[1] ? 1.17 : .98) : 1;
  return { kind: water ? 'water' : snow ? 'snow' : 'fork', speed, grip: water ? 9 : snow ? 10 : 13, steer: water ? .9 : 1, boost:!!pad, duration:pad?.[2], ground: true };
}

function eventState(kind, index, elapsed, sideMark) {
  const time = elapsed / 1000 + index * 2.17;
  const period = kind === 'beat' ? 3 : kind === 'gate' ? 6 : kind === 'geyser' ? 5 : 8;
  const phase = (time % period) / period;
  const wave = Math.sin(phase * 2 * Math.PI);
  const side = phase < .5 ? -1 : 1;
  let x = wave * 7, width = 3.4, span = .0026, active = true;
  if (kind === 'bridge') {
    x = 0; width = 7; span = .028; active = wave > 0;
  } else if (kind === 'signal' || kind === 'beat') {
    x = side * 5.8; width = 5.25; span = kind === 'signal' ? .006 : .005;
  } else if (kind === 'wind') {
    x = 0; width = 14; span = .025;
  } else if (kind === 'ice' || kind === 'sand' || kind === 'tide') {
    x = wave * 5.8; width = 5.6; span = .019;
  } else if (kind === 'geyser') {
    x = 0; width = 3.6; active = phase > .45;
  } else if (kind === 'chicane') {
    width = 5.8; span = .002;
  } else if (kind === 'ski') {
    width = 3.7; span = .002;
  } else if (kind !== 'gate') {
    // The obstacle moves beyond the rails before reversing direction.
    x = wave * (kind === 'rail' ? 22 : 16);
    width = kind === 'rail' ? 6.1 : kind === 'herd' ? 3.7 : 2.55;
    span = .0016;
  }
  if (sideMark === 'L' || sideMark === 'R') x = sideMark === 'L' ? -5.8 : 5.8;
  return { kind, x, width, span, wave, phase, active };
}

function bridgeRise(u, wave) {
  return Math.abs(u) < 1 ? (1 + Math.cos(Math.PI * u)) * (1 + wave) * 1.35 : 0;
}

// Query the nearest live feature. Bots may look past a feature they just
// cleared to set up the next turn before reaching the midpoint.
function nearbyEvent(map, t, elapsed, stage, length, speed) {
  const events = WORLD_EVENTS[map];
  if (!events) return null;
  const centers = eventCenters(map);
  const links = SECTORS[map]?.[1];
  let nearest = null, best = Infinity;
  const range = length ? 70 / length : .028;
  for (let i=0; i<3+(links?.length ?? 0); i++) {
    const link = i>=3 ? links[i-3] : null;
    const ahead = (link ? link[0] : centers[i]) - t;
    const distance = Math.abs(ahead);
    if (distance > range || distance >= best || (link && !activeAt(link[2],stage))) continue;
    const arrival = elapsed + (length ? 1000 * Math.max(0,ahead) * length / Math.max(15,speed) : 0);
    const z = eventState(link ? link[1] : events[i],i,arrival,link?.[2][stage-1]);
    if (ahead < -z.span || (!length && distance > z.span)) continue;
    if ((map==='alpine-rail'||map==='giza-sands'||map==='venice-tide') && (z.kind==='sand' || z.kind==='ice' || z.kind==='tide')) {
      const edge=bankEdge(map,i,length ? 0 : -ahead/z.span);
      z.width=(13.2-Math.abs(edge))/2;
      z.x=edge+Math.sign(edge)*z.width;
    }
    best = distance;
    z.distance = distance;
    nearest = z;
  }
  return nearest;
}
function worldMotion(map, t, lat, elapsed, stage) {
  const z = nearbyEvent(map,t,elapsed,stage);
  if (map==='alpine-rail' && t>=PISTE[0] && t<PISTE[1]) {
    return {kind:z?'ski':'snow',grip:10,steer:.95,speed:1.06,ground:true,
      boost:!!z && Math.abs(lat-z.x)<=z.width};
  }
  if (!z) return null;
  const {kind,distance} = z;
  const inside = Math.abs(lat - z.x) <= z.width;
  let boost = false, grip = 13, steer = 1, speed = 1, push = 0, drag = 0, impact = false;
  if (kind === 'chicane') {
    boost = inside;
    if (lat * z.x <= 0) { impact = true; drag = 78; push = z.x * 7; boost = false; }
  } else if (kind === 'wind') push = z.wave * 39;
  else if (kind === 'bridge') boost = inside && z.active && distance < .003;
  else if (kind === 'signal' || kind === 'beat' || kind === 'gate') {
    boost = inside;
    if (kind === 'signal' && Math.abs(lat + z.x) <= z.width) drag = 26;
  } else if (inside && z.active) {
    if (kind === 'ice') { grip = 4; steer = .82; }
    else if (kind === 'sand') { speed = .72; drag = 9; }
    else if (kind === 'tide') { speed = .83; push = 24 * z.wave; }
    else {
      impact = true;
      drag = kind === 'rail' ? 128 : 92;
      // A glancing hit nudges toward the nearer clear lane, without pinning
      // stopped drivers at a crossing or taking away their steering.
      push = (lat >= z.x ? 1 : -1) * 42;
    }
  } else return null;
  return { kind, speed, steer, grip, push, drag, boost, impact, ground: true };
}

// Leave enough speed to recover from a crossing even with several karts nearby.
// A stunned, stopped kart shouldn't slide sideways across the whole track.
function sidePush(motion,speed) {
  return motion.kind==='wind' ? motion.push*Math.min(1,Math.abs(speed)/12) : motion.push;
}
function eventSpeed(speed, motion, dt) {
  return motion?.drag && speed > 12 ? Math.max(12, speed - motion.drag * dt) : speed;
}

function eventLane(map, t, length, elapsed, speed, stage = 1) {
  const z = nearbyEvent(map,t,elapsed,stage,length,speed);
  if (!z) return null;
  const kind = z.kind;
  if (kind === 'gate' || kind === 'signal' || kind === 'beat' || kind === 'bridge' || kind === 'chicane' || kind === 'ski') return z.x;
  if (kind === 'wind') return -z.wave * 2;
  if (!z.active || Math.abs(z.x) > z.width + 4) return null;
  return (z.x >= 0 ? -1 : 1) * Math.min(8, z.width + 2);
}

// Short jumps are guided between the two road lips. Keep lateral control
// but carry a braking or stunned kart all the way to the landing.
const LAUNCH_RUN = .009;
const LEAPS = {
  'iceland-lights': [[.554,.611],[.729,.771]],
  'marrakesh-market': [[.221,.23],[.248,.255],[.532,.537],[.553,.558],[.581,.586],[.597,.603],[.798,.805]],
  'kenya-safari': [[.372,.426],[.471,.479],[.803,.852],[.868,.919],[.934,.976]],
  'alpine-rail': [[.151,.215]],
  'venice-tide': [[.8,.852]],
  'dutch-windmills': [[.347,.386]],
  'outback-rush': [[.41,.422],[.694,.762]],
  'guilin-river': [[.207,.263]],
  'paris-glow': [[.161,.218],[.37,.385],[.559,.571],[.584,.6]],
  'rio-carnival': [[.142,.153],[.164,.176],[.49,.499],[.51,.519],[.53,.539],[.753,.794]],
  'coral-reef': [[.769,.852]],
};
function runUp(a,b) { return Math.min(LAUNCH_RUN,(b-a)*.45); }
function flights(map) { return map === 'sky-harbor' ? ZONES.glides : LEAPS[map]; }
// Steer relative to the air corridor. Release levels the wing and holds
// the chosen line. Only the outer edges guide the pilot back in.
function leapAngle(lat, steer, leap, angle, dt) {
  const room = Math.max(0, Math.min(1, (9 - Math.sign(steer)*lat)/3.5));
  const edge = Math.sign(lat)*Math.max(0,Math.abs(lat)-8.5);
  const target = steer*(leap ? .17 : .26)*room - edge*.06;
  const current = Math.max(-.42,Math.min(.42,angle));
  const change = (target-current)*(1-Math.exp(-(steer ? 10 : 15)*dt));
  return current + Math.max(-2.25*dt,Math.min(2.25*dt,change));
}
function flightSteer(aim, lat) { return Math.max(-1, Math.min(1, (aim-lat)*.32)); }
function leapSpeed(speed, leap) { return Math.max(leap ? 43 : 22, speed); }
function arc(map,t,a,b) {
  const u = (t-a)/(b-a);
  const lift = map === 'sky-harbor' ? 12*Math.sin(Math.PI*u) : Math.max(8,850*(b-a))*u*(1-u);
  // Match the ramp incline and flare over the landing deck. Leave the
  // middle of the arc (all three boost rings) at its original altitude.
  if (u < .16) return lift*(1-.38*(1-u/.16)**3);
  if (u > .84) return lift*(1-.82*((u-.84)/.16)**3);
  return lift;
}
function flightHeight(map,t) {
  const spans = flights(map);
  if (spans) for (const [a,b] of spans) {
    if (t>=a && t<b) return arc(map,t,a,b);
  }
  return null;
}

// Use the same normalized boundaries to cut the road mesh and drive the engine.
const RAINBOW_RUNS = {
  'rainbow-orbit': [0,1],
  'sky-harbor': [.51,.603],
  'iceland-lights': [.616,.699],
  'paris-glow': [.837,.924],
  'rio-carnival': [.259,.32],
};
function courseMotion(map, t, lateral = 0, elapsed = 0, stage = 1) {
  // A continuous power rail raises the engine ceiling while preserving
  // normal braking, coasting, drift charging and stackable item boosts.
  const rainbow = RAINBOW_RUNS[map];
  if (rainbow && t >= rainbow[0] && t < rainbow[1]) return {kind:'prism',speed:1.25,accel:1.55,ground:true};
  const spans = flights(map);
  if (spans) {
    for (const [start, end] of spans) {
      if (t >= start-runUp(start,end) && t < start) return {kind:'launch',speed:1.18,steer:.85,grip:14,ground:true,boost:true,duration:1.6};
      if (t < start || t >= end) continue;
      const height = arc(map,t,start,end);
      if (map !== 'sky-harbor') return {kind:'glide',leap:true,height,speed:1.2,steer:.72,grip:8};
      let boost = false;
      for (const [fraction, offset] of ZONES.rings) {
        if (Math.abs(t - (start + fraction * (end - start))) <= 0.0015 && Math.abs(lateral - zoneLane(start,offset-128,stage)) <= 3.8) boost = true;
      }
      return { kind: 'glide', height, speed: 1.10, steer: 0.72, grip: 8, boost };
    }
  }
  if (map === 'coral-reef') {
    const lane=forkMotion(map,t,lateral,stage,elapsed);
    if (lane) return {kind:'dive',speed:.93,steer:.92,grip:11,boost:lane.boost,ground:true,duration:lane.duration};
    if (t < ZONES.water[0][0] || t >= ZONES.water[1][1]) return null;
    let boost = false;
    for (const [start, end, offset] of ZONES.currents) {
      if (t >= start && t < end && Math.abs(lateral - zoneLane(start,offset-128,stage)) <= 3) boost = true;
    }
    return t >= ZONES.dive[0] && t < ZONES.dive[1]
      ? { kind: 'dive', height: 0, speed: 0.90, steer: 0.92, grip: 11, boost }
      : { kind: 'water', height: 0, speed: 0.97, steer: 0.90, grip: 10.5, boost };
  }
  return forkMotion(map, t, lateral, stage, elapsed) ?? worldMotion(map, t, lateral, elapsed, stage);
}
const ROCKET_STARTS = { full: [1.2, 1], partial: [0.5, 0.7], stall: [0.9, 0] };

function physicsSubsteps(dtMs) {
  return Math.max(1, Math.ceil(dtMs * RACE_RULES.physicsHz / 1000 - 1e-9));
}

function rocketStart(heldMs) {
  if (heldMs < 200) return null;
  if (heldMs <= 950) return ROCKET_STARTS.full;
  if (heldMs <= 1300) return ROCKET_STARTS.partial;
  return ROCKET_STARTS.stall;
}
function statMultiplier(value, min, max) {
  return min + (max - min) * Math.min(1, Math.max(0, ((Number.isFinite(value) ? value : 3) - 1) / 4));
}
// Five base-5 digits, least significant first: body, tires, wings, dive pods, floats.
// Each part trades quarter points in speed, acceleration, steering and weight.
// Values are biased by 4 because the portable room disallows unary minus in tables.
// Stock parts are neutral so older replays and unmodified karts keep their tuning.
const KIT_BONUSES = [
  [[4,4,4,4], [4,6,6,0], [5,2,2,7], [7,3,3,3], [2,7,5,2]],
  [[4,4,4,4], [6,4,2,4], [3,3,5,5], [4,6,4,2], [3,4,6,3]],
  [[4,4,4,4], [5,4,3,4], [4,4,5,3], [4,5,4,3], [3,4,4,5]],
  [[4,4,4,4], [4,5,3,4], [5,3,4,4], [3,4,5,4], [4,3,4,5]],
  [[4,4,4,4], [4,3,5,4], [5,4,4,3], [3,5,4,4], [4,4,3,5]],
];
// Deal each slot in a different order. The first five CPUs cover all five
// options per slot. Change the equipment on the second pass through the bodies.
function botKit(seed, index) {
  let kit = 0;
  for (let p = 1; p < 3125; p *= 5) {
    const slot = Math.floor(seed / p) + index * (1 + p % 3);
    kit += p * ((slot + (index >= 5 && p > 1 ? 1 : 0)) % 5);
  }
  return kit;
}
function garageStats(stats, kit) {
  if (!kit || !Number.isInteger(kit) || kit < 0 || kit >= 3125) return stats;
  let { speed, accel, handling, weight } = stats;
  for (let i = 0; kit > 0; i++, kit = Math.floor(kit / 5)) {
    const d = KIT_BONUSES[i][kit % 5];
    speed += (d[0] - 4) / 4; accel += (d[1] - 4) / 4; handling += (d[2] - 4) / 4; weight += (d[3] - 4) / 4;
  }
  return { speed, accel, handling, weight };
}
function kartTuning(stats, kit) {
  stats = garageStats(stats, kit);
  return {
    maxSpeed: RACE_RULES.maxSpeed * statMultiplier(stats.speed, 0.93, 1.07),
    accel: RACE_RULES.accel * statMultiplier(stats.accel, 0.8, 1.28),
    turnRate: 2.15 * statMultiplier(stats.handling, 0.88, 1.14),
    driftCharge: statMultiplier(stats.handling, 0.92, 1.1),
    mass: statMultiplier(stats.weight, 0.75, 1.4),
  };
}
function coinSpeedFactor(coins = 0) {
  return 1 + Math.min(RACE_RULES.coinCap, Math.max(0, coins)) * RACE_RULES.coinSpeed;
}
function roadTopSpeed(base, boost, offroad) {
  return (offroad && !boost ? base * RACE_RULES.offroadSpeed : base) + RACE_RULES.boostSpeed * boost;
}
function drivingSpeed(speed, top, accel, throttle, brake, boostAccel, spinDrag, offroad, dt) {
  if (boostAccel > 0) {
    if (speed < top) speed = Math.min(top, speed + boostAccel * dt);
  } else if (brake > 0 && brake >= throttle) {
    speed = speed > 0.5 ? Math.max(0, speed - RACE_RULES.brake * brake * dt)
      : Math.max(-RACE_RULES.reverseSpeed, speed - accel * 0.7 * brake * dt);
  } else if (throttle > 0) {
    if (speed < 0) speed = Math.min(0, speed + RACE_RULES.brake * throttle * dt) + (speed > -1 ? accel * throttle * dt : 0);
    else if (speed < top) speed = Math.min(top, speed + accel * Math.max(0.3, 1.6 - 1.2 * speed / Math.max(1, top)) * throttle * dt);
  } else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - RACE_RULES.coast * dt);
  if (spinDrag > 0) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - spinDrag * dt);
  if (speed > top) speed = Math.max(top, speed - (offroad && !boostAccel ? RACE_RULES.offroadOverspeed : RACE_RULES.overspeed) * dt);
  return speed;
}
// Horizontal turns look vertical on a wall and bend the other way upside
// down. Use the rendered bank to project the road tangent, never the input.
const ROAD_BANKS = {
  'rainbow-orbit': [.787,.924,360,0,true],
  'iceland-lights': [.616,.699,360],
  'marrakesh-market': [.627,.755,78,0,true],
  'rio-carnival': [.226,.330,86,.22,true],
  'outback-rush': [.618,.682,78,.10],
  'mexico-fiesta': [.601,.693,75,.12],
};
function roadRoll(map,t) {
  const spec = ROAD_BANKS[map];
  if (!spec || t<=spec[0] || t>=spec[1]) return 0;
  const [from,to,degrees,hold=0,reverse] = spec;
  const u = (t-from)/(to-from), radians = degrees*Math.PI/(reverse ? -180 : 180);
  if (degrees===360) return radians*u*u*(3-2*u);
  const phase = Math.min(1,2*Math.min(u,1-u)/(1-hold));
  return radians*(1-Math.cos(Math.PI*phase))/2;
}
function steeringRate(speed, tuning) {
  return tuning.turnRate * Math.min(1, Math.abs(speed) / 9) * (1 - 0.16 * Math.min(1, Math.abs(speed) / tuning.maxSpeed));
}
function canStartDrift(speed, steer) {
  return speed > RACE_RULES.driftMinSpeed && Math.abs(steer) > RACE_RULES.driftSteer;
}
function driftChargeFor(charge, steerIntoDrift, multiplier, dt) {
  const rate = 1 + steerIntoDrift * (steerIntoDrift < 0 ? 0.3 : 0.4);
  return charge + rate * multiplier * dt;
}
function driftLevelFor(charge) {
  const thresholds = RACE_RULES.driftThresholds;
  let level = 0;
  while (level < thresholds.length && charge >= thresholds[level]) level++;
  return level;
}
function driftBlendFor(seconds) {
  const t = Math.min(1, seconds / 0.15);
  return t * t * (3 - 2 * t);
}
function driftTopSpeed(roadTop, entrySpeed, driftingFor) {
  const entry = Math.min(roadTop, entrySpeed > 0 ? entrySpeed : roadTop);
  const target = Math.max(Math.min(entry, RACE_RULES.driftMinSpeed + 1.5), entry * RACE_RULES.driftSpeedFactor);
  return entry + (target - entry) * driftBlendFor(driftingFor);
}
function driftYawFor(yaw, dir, steer, turnRate, blend) {
  return yaw + (dir * 0.54 * (1 + steer * dir) * turnRate * 1.08 - yaw) * blend;
}
function driftGripFor(blend) { return 13 + (4.9 - 13) * blend; }
function driftPushFor(steerIntoDrift) { return 0.055 * (1 + Math.min(0, steerIntoDrift)); }
// Look ahead through the open space between beds. This is steering advice
// only: the physical divider still ends at each circular kerb.
function islandAvoid(map,t,lat,future,travel) {
  const beds=ROAD_ISLANDS[map];
  if (beds) for (const center of beds.centers) {
    const d=center-t;
    if (d<0 || d>travel) continue;
    const side=Math.sign(Math.abs(lat)>3 ? lat : future) || 1;
    return side*Math.min(1, (1-d/travel)*5, Math.max(0,(beds.radius+3.75-side*future)/3));
  }
  return 0;
}
function assistStrength(lateral, predictedLateral, edge) {
  if (Math.abs(predictedLateral) <= Math.abs(lateral) + 0.25) return 0;
  const t = Math.min(1, Math.max(0, (Math.abs(predictedLateral) - (edge - 1.6)) / 2.4));
  return t * t * (3 - 2 * t);
}
function wallParallelKeep(impact) { return 1 - 0.12 * Math.min(1, impact / 12); }
function kartDriftYaw(dir, steer) { return -dir * 0.42 * (0.85 + 0.15 * steer * dir); }
function kartWallReach(forwardTowardWall) {
  const n = Math.min(1, Math.abs(forwardTowardWall));
  return RACE_RULES.kartHalfLength * n + RACE_RULES.kartHalfWidth * Math.sqrt(1 - n * n);
}
function kartContactAllowed(spin, stall, respawn) { return !(respawn > 0 || spin > 0 && !stall); }
function kartImpactImpulse(impact, ma, mb) { return (1 + RACE_RULES.kartRestitution) * impact / (1 / ma + 1 / mb); }

// SAT on the two chassis footprints. Sweeping their relative translation catches fast crossings between ticks.
function kartHullContact(x, y, ax, ay, bx, by, scaleA = 1, scaleB = 1, oldX = x, oldY = y) {
  const length = RACE_RULES.kartHalfLength, width = RACE_RULES.kartHalfWidth;
  let entry = 0, exit = 1, depth = Infinity, initiallyOverlapping = true;
  let nx = 0, ny = 0, sweepX = 0, sweepY = 0;
  for (const [fx, fy] of [[ax, ay], [-ay, ax], [bx, by], [-by, bx]]) {
    const reach = scaleA * (length * Math.abs(fx * ax + fy * ay) + width * Math.abs(fx * ay - fy * ax)) +
      scaleB * (length * Math.abs(fx * bx + fy * by) + width * Math.abs(fx * by - fy * bx));
    const past = oldX * fx + oldY * fy;
    const now = x * fx + y * fy;
    initiallyOverlapping &&= Math.abs(past) < reach;
    const overlap = reach - Math.abs(now);
    if (overlap < depth) {
      depth = overlap;
      const sign = now < 0 ? -1 : 1;
      nx = fx * sign; ny = fy * sign;
    }
    const delta = now - past;
    if (Math.abs(delta) < 1e-6) {
      if (Math.abs(past) >= reach) return null;
    } else {
      const near = (Math.sign(delta) * -reach - past) / delta;
      const far = (Math.sign(delta) * reach - past) / delta;
      if (near >= entry) {
        entry = near;
        sweepX = -Math.sign(delta) * fx; sweepY = -Math.sign(delta) * fy;
      }
      exit = Math.min(exit, far);
      if (entry > exit) return null;
    }
  }
  if (!initiallyOverlapping) return { nx: sweepX, ny: sweepY, depth: 0.001, time: entry };
  return depth > 0 ? { nx, ny, depth, time: 1 } : null;
}

function circleSweep(x, y, dx, dy, radius) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy;
  const discriminant = b * b - a * c;
  if (!a || b >= 0 || discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : Infinity;
}

function boxSweep(x, y, dx, dy, halfX, halfY) {
  if ((!dx && Math.abs(x) > halfX) || (!dy && Math.abs(y) > halfY)) return Infinity;
  const x0 = dx ? (-halfX - x) / dx : -Infinity, x1 = dx ? (halfX - x) / dx : Infinity;
  const y0 = dy ? (-halfY - y) / dy : -Infinity, y1 = dy ? (halfY - y) / dy : Infinity;
  const entry = Math.max(0, Math.min(x0, x1), Math.min(y0, y1));
  return entry <= Math.min(1, Math.max(x0, x1), Math.max(y0, y1)) ? entry : Infinity;
}

function kartHullHit(x, y, dx, dy, fx, fy, radius, scale = 1) {
  const length = RACE_RULES.kartHalfLength * scale, width = RACE_RULES.kartHalfWidth * scale;
  const f = x * fx + y * fy, s = y * fx - x * fy;
  const df = dx * fx + dy * fy, ds = dy * fx - dx * fy;
  if (boxSweep(f, s, df, ds, length + radius, width + radius) === Infinity) return Infinity;
  const time = Math.min(boxSweep(f, s, df, ds, length + radius, width), boxSweep(f, s, df, ds, length, width + radius));
  if (time === 0) return time;
  return Math.min(time, circleSweep(f + length, s + width, df, ds, radius), circleSweep(f + length, s - width, df, ds, radius),
    circleSweep(f - length, s + width, df, ds, radius), circleSweep(f - length, s - width, df, ds, radius));
}
function jumpVelocity(speed) { return 9.5 + 0.17 * speed; }
function hopHeight(seconds = 0) { return Math.max(0, seconds * (RACE_RULES.hopVelocity - RACE_RULES.hopGravity * seconds * 0.5)); }
function rampSampleCount(stepSize) { return Math.max(4, Math.round(9 / stepSize)); }
// END SHARED RACE RULES

const LIMIT = 90000;
const BANANA_GRACE = 550;
const BANANA_LIFETIME = 16000;
const BANANA_LIMIT = 20;
const TRAIL_DISTANCE = 2.45;
const SHELL_LIMIT = 20;
const ITEM_BOX_ITEMS = ['mushroom', 'banana', 'shield', 'green_shell', 'magnet', 'mushroom', 'red_shell', 'coin_pouch', 'banana', 'pulse'];

// BEGIN SHARED TRACK MATH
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
// END SHARED TRACK MATH
// All boxes in a row share a station. Decode its distance once and skip distant rows.
function boxRow(course, first) { return station(course.boxes,3*(first/ITEM_ROW.count)); }
function loopDelta(course, to, from) { return wrap(to - from + course.length / 2, course.length) - course.length / 2; }
function itemKind(item) { return item === true ? 'mushroom' : ITEM_BOX_ITEMS.includes(item) ? item : null; }
function canContact(racer) { return racer.finish === null && !racer.abandoned && kartContactAllowed(racer.spin, racer.stall, racer.respawn); }
function valid(input) {
  return input && typeof input === 'object' && !Array.isArray(input) &&
    Number.isFinite(input.f) && Number.isFinite(input.b) && Number.isFinite(input.s) &&
    input.f >= 0 && input.f <= 1 && input.b >= 0 && input.b <= 1 && Math.abs(input.s) <= 1 &&
    typeof input.d === 'boolean' && typeof input.i === 'boolean' &&
    (input.p === undefined || typeof input.p === 'boolean') &&
    (input.q === undefined || (Number.isSafeInteger(input.q) && input.q > 0)) &&
    (input.h === undefined || typeof input.h === 'boolean') && (input.r === undefined || typeof input.r === 'boolean') &&
    (input.l === undefined || typeof input.l === 'boolean') &&
    (input.ping === undefined || (Number.isSafeInteger(input.ping) && input.ping > 0));
}
function driver(seat, name = null) {
  return { name, characterIndex: seat % 8, bot: false, abandoned: false, at: -8 - Math.floor(seat / 2) * 5.2,
    lat: seat % 2 ? 4.5 : -4.5, angle: 0, speed: 0, slip: 0,
    steer: 0, throttle: 0, input: NEUTRAL, inputAck: 0, inputClock: 0, silence: 0, drift: 0, charge: 0, level: 0,
    hop: 0, bodyYaw: 0, driftTime: 0, driftEntrySpeed: 0, driftArmed: false, assist: 0, item: null, reserveItem: null, itemCooldown: 0,
    pickupCount: 0, pickupSlot: 0, pickupBox: 0, drawUntil: 0, awardCount: 0, awardItem: null,
    itemUseCount: 0, itemUsed: null, trailingItem: null, itemBlockCount: 0, blockAt: 0, blockLat: 0,
    coins: 0, coinPickups: 0, coinLosses: 0, lastCoinId: -1, shieldBlocks: 0, shieldTimer: 0, magnetTimer: 0,
    boost: 0, boostKind: '', boostCount: 0, boostStrength: 1, padLock: 0, launchHeldAt: null,
    airHeight: 0, airVy: 0, rampLock: false, rampCooldown: 0, driftHeld: false, trickTime: null,
    jumpCount: 0, landCount: 0, landImpact: 0,
    spin: 0, spinDuration: 0, stall: false, invuln: 0, respawn: 0, hitCount: 0, hitBy: -1, hitItem: null,
    bumpCooldown: 0, bumpCount: 0, bumpWith: -1, bumpImpact: 0, bumpClock: 0,
    wallCooldown: 0, wallCount: 0, wallImpact: 0,
    lap: 1, lapStarted: 0, bestLap: null, finish: null };
}

function validCharacter(index) { return Number.isInteger(index) && index >= 0 && index < 8; }

function changeDriver(state, racers, seat) {
  if (!state.pendingInputs) return { ...state, racers };
  const pendingInputs = state.pendingInputs.map((actions, index) => index === seat ? [] : actions);
  return { ...state, racers, pendingInputs };
}

export function initial(seats, rng, setup) {
  const course = circuit(setup?.map);
  const selectedCharacters = setup?.characters ?? [];
  const remainingCharacters = Array.from({ length: 8 }, (_, index) => index)
    .filter(index => !selectedCharacters.includes(index));
  const racers = Array.from({ length: seats }, (_, seat) => {
    const racer = driver(seat);
    const selected = selectedCharacters[seat];
    const paint = setup?.paints?.[seat];
    racer.paint = Number.isInteger(paint) && paint >= 0 && paint <= 16777215 ? paint : null;
    const kit = setup?.kits?.[seat];
    racer.kit = Number.isInteger(kit) && kit > 0 && kit < 3125 ? kit : 0;
    racer.characterIndex = validCharacter(selected) ? selected : remainingCharacters.shift() ?? racer.characterIndex;
    return racer;
  });
  return { racers, kitSeed: setup?.kitSeed ?? 0, boxes: Array(course.boxes.length/3 * ITEM_ROW.count).fill(0), bananas: [], nextBananaId: 1, shells: [], nextShellId: 1,
    coinReady: Array(coinLayout(course.map).length).fill(0), drops: [],
    ...(setup?.series ? { series: setup.series, rounds: [] } : {}),
    ...(setup?.startGate === 'waiting' || setup?.startGate === 'loading' || setup?.series
      ? { staging: { phase: setup.startGate, ms: 0, ready: racers.map(() => false) } } : {}),
    clock: 0, elapsed: 0, finishDeadline: null, length: course.length, difficulty: Object.hasOwn(CLASS_SPEED, setup?.difficulty) ? setup.difficulty : 'normal',
    map: course.map,
    driveMode: setup?.driveMode === 'assist' ? 'assist' : 'manual',
    laps: courseLaps(course.map), done: false };
}

export function onJoin(state, seat, player) {
  const racers = state.racers.slice();
  const current = racers[seat];
  const computer = player?.bot === true;
  const activeSeat = state.clock > 0 || (current.bot && !computer);
  const name = computer ? `CPU ${seat + 1}`
    : typeof player?.name === 'string' ? player.name.slice(0, 30) : `Racer ${seat + 1}`;
  racers[seat] = { ...(activeSeat ? current : driver(seat)), name,
    kit: computer && current.name === null
      ? botKit(state.kitSeed, racers.filter(r => r.bot).length)
      : current.kit ?? 0,
    paint: current.paint ?? null,
    characterIndex: !activeSeat && validCharacter(player?.characterIndex) ? player.characterIndex : current.characterIndex,
    bot: computer, abandoned: false, input: NEUTRAL, silence: 0 };
  return changeDriver(state, racers, seat);
}

export function onLeave(state, seat) {
  if (state.done) return state;
  const racers = state.racers.slice();
  if (state.clock > 0 || racers.every(racer => racer.name !== null)) {
    racers[seat] = { ...racers[seat], abandoned: true, input: NEUTRAL, speed: 0, slip: 0,
      drift: 0, driftEntrySpeed: 0, charge: 0, level: 0, boost: 0, trailingItem: null, drawUntil: 0 };
  } else {
    racers[seat] = driver(seat);
  }
  return changeDriver(state, racers, seat);
}

function consumeSlot(racer) {
  racer.item = racer.reserveItem;
  racer.reserveItem = null;
  racer.trailingItem = null;
  racer.itemCooldown = RACE_RULES.itemCooldown;
  if (racer.drawUntil > 0) racer.pickupSlot = 0;
}

function completeItemDraw(racer, seat, elapsed) {
  if (!(racer.drawUntil > 0) || elapsed < racer.drawUntil) return;
  const index = (racer.pickupCount - 1 + seat + 2 * Math.floor(racer.pickupBox / 5)) % ITEM_BOX_ITEMS.length;
  const item = ITEM_BOX_ITEMS[index];
  if (racer.pickupSlot === 1) racer.reserveItem = item;
  else {
    racer.item = item;
    racer.itemCooldown = Math.max(racer.itemCooldown, RACE_RULES.itemDrawRecovery);
  }
  racer.drawUntil = 0;
  racer.awardItem = item;
  racer.awardCount = (racer.awardCount ?? 0) + 1;
}

function stretchAt(course, racer) {
  return course.fork ? street(racer.at, course, racer.lat)[3] : 1;
}

function trailingPosition(racer, course) {
  return { at: racer.at - Math.cos(racer.angle) * TRAIL_DISTANCE / stretchAt(course, racer),
    lat: racer.lat - Math.sin(racer.angle) * TRAIL_DISTANCE };
}

function gainCoins(racer, amount, id, classSpeed) {
  racer.coins = Math.min(RACE_RULES.coinCap, (racer.coins ?? 0) + amount);
  racer.coinPickups = (racer.coinPickups ?? 0) + amount;
  racer.lastCoinId = id;
  const top = kartTuning(RACER_STATS[racer.characterIndex], racer.kit).maxSpeed * classSpeed * coinSpeedFactor(racer.coins);
  if (racer.speed >= 0 && racer.speed < top) racer.speed = Math.min(top, racer.speed + RACE_RULES.coinKick * amount);
}

function consumeItem(racer, seat, elapsed, classSpeed, room, course) {
  const item = racer.item;
  consumeSlot(racer);
  racer.itemUseCount = (racer.itemUseCount ?? 0) + 1;
  racer.itemUsed = item;
  if (item === 'shield') {
    racer.shieldTimer = RACE_RULES.shieldTime;
    return;
  }
  if (item === 'magnet') {
    racer.magnetTimer = RACE_RULES.magnetTime;
    return;
  }
  if (item === 'coin_pouch') {
    gainCoins(racer, 2, -1, classSpeed);
    boost(racer, RACE_RULES.pouchBoost, 'item', classSpeed);
    return;
  }
  // Apply all pulses together after movement, so seat order cannot bypass a shield.
  if (item === 'pulse') return;
  if (item === 'mushroom') {
    boost(racer, RACE_RULES.mushroomBoost, 'item', classSpeed);
    return;
  }
  if (item !== 'banana') {
    addShell(item, racer, seat, elapsed, room, course);
    return;
  }
  const at = wrap(racer.at - Math.cos(racer.angle) * 3 / stretchAt(course, racer), course.length);
  const [, left, right] = street(at, course, racer.lat);
  const bounds = forkLimits(course.map,at/course.length,racer.lat,racer.stage);
  const lat = clamp(racer.lat - Math.sin(racer.angle) * 3, (bounds?.[0] ?? -left)+.75, (bounds?.[1] ?? right)-.75);
  if (room.bananas.length >= BANANA_LIMIT) room.bananas.shift();
  room.bananas.push({ id: room.nextBananaId++, owner: seat, at, lat, born: elapsed, expires: elapsed + BANANA_LIFETIME });
}

// BEGIN SHARED KART MOTION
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
// END SHARED KART MOTION

function launch(racer, previousClock, clock, classSpeed) {
  const COUNTDOWN = RACE_RULES.countdownMs;
  if (previousClock > COUNTDOWN) return;
  if (racer.input.f <= 0.5) racer.launchHeldAt = null;
  else racer.launchHeldAt ??= previousClock;
  if (clock <= COUNTDOWN || racer.launchHeldAt === null) return;
  const held = COUNTDOWN - racer.launchHeldAt;
  racer.launchHeldAt = null;
  const start = rocketStart(held);
  if (!start) return;
  const [seconds, strength] = start;
  if (strength) boost(racer, seconds, 'start', classSpeed, strength);
  else {
    racer.spin = racer.spinDuration = seconds;
    racer.stall = true;
  }
}

function clearance(racer, course) {
  if (racer.airHeight > 0 && flightHeight(course.map,wrap(racer.at,course.length)/course.length) !== null) return 0;
  return racer.airHeight > 0 ? racer.airHeight - Math.max(0, rampRise(racer.at, racer.lat, course, racer.stage)) : 0;
}

function move(racer, seat, seconds, itemPressed, itemReleased, driftPressed, elapsed, room, course) {
  const disabled = racer.spin > 0 || racer.respawn > 0;
  const itemReady = !disabled && racer.item && !(racer.itemCooldown > 0);
  const smart = room.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[room.difficulty];
  const motion = prepareDriver(racer, seconds, disabled, smart, classSpeed, course, elapsed, driftPressed);
  if (!itemReady || (racer.trailingItem && racer.trailingItem !== racer.item)) racer.trailingItem = null;
  else if (racer.trailingItem && !racer.input.h) {
    racer.trailingItem = null;
    if (itemReleased) consumeItem(racer, seat, elapsed, classSpeed, room, course);
  } else if (!racer.trailingItem && itemPressed) {
    if (racer.input.h && (racer.item === 'banana' || racer.item === 'green_shell' || racer.item === 'red_shell')) racer.trailingItem = racer.item;
    else consumeItem(racer, seat, elapsed, classSpeed, room, course);
  }
  advanceDriver(racer, seconds, elapsed, room.laps, disabled, smart, classSpeed, course, motion);
  if (racer.finish !== null) return;
  if (!disabled && !racer.reserveItem && !racer.drawUntil && clearance(racer, course) < 2.25) {
    const at = wrap(racer.at, course.length);
    for (let first = 0; first < room.boxes.length; first += ITEM_ROW.count) {
      const distance = loopDelta(course, at, boxRow(course, first));
      if (Math.abs(distance) >= ITEM_ROW.radius) continue;
      let index = -1, best = ITEM_ROW.radius ** 2 - distance ** 2;
      for (let lane = 0; lane < ITEM_ROW.count; lane++) {
        if (room.boxes[first + lane] > elapsed) continue;
        const d = (racer.lat - boxLane(lane)) ** 2;
        if (d < best) { best = d; index = first + lane; }
      }
      if (index < 0) continue;
      racer.pickupSlot = racer.item ? 1 : 0;
      racer.pickupBox = index;
      racer.pickupCount = (racer.pickupCount ?? 0) + 1;
      racer.drawUntil = elapsed + RACE_RULES.itemDraw * 1000;
      room.boxes[index] = elapsed + 4200;
      break;
    }
  }
  completeItemDraw(racer, seat, elapsed);
}

function itemChassis(previous, racer, course) {
  const [curve,,, stretch] = street(racer.at, course, racer.lat);
  const heading = racer.angle - (racer.bodyYaw ?? 0);
  return {
    at: previous.at, lat: previous.lat, along: racer.at - previous.at, side: racer.lat - previous.lat,
    scale: stretch * clamp(1 - curve * racer.lat, 0.6, 1.4), fx: Math.cos(heading), fy: Math.sin(heading),
    fromHeight: clearance(previous, course) + hopHeight(previous.hop), toHeight: clearance(racer, course) + hopHeight(racer.hop),
  };
}

function itemChassisContact(course, from, along, side, chassis) {
  const x = loopDelta(course, from.at, chassis.at), y = from.lat - chassis.lat;
  const dx = along - chassis.along, dy = side - chassis.side;
  if (Math.abs(x) > 3.5 / chassis.scale + Math.abs(dx) || Math.abs(y) > 2.5 + Math.abs(dy)) return Infinity;
  const time = kartHullHit(x * chassis.scale, y, dx * chassis.scale, dy, chassis.fx, chassis.fy, 0.75);
  if (time === Infinity) return time;
  const verticalGap = mix(chassis.fromHeight, chassis.toHeight, time);
  return verticalGap < 1.25 ? time : Infinity;
}

function hitBananas(course, racers, previous, chassis, bananas, elapsed) {
  for (let i = bananas.length - 1; i >= 0; i--) {
    const banana = bananas[i];
    for (const [seat, racer] of racers.entries()) {
      if (!canContact(racer) || racer.invuln > 0 || !canContact(previous[seat])) continue;
      if (seat === banana.owner && elapsed - banana.born < BANANA_GRACE) continue;
      if (itemChassisContact(course, banana, 0, 0, chassis[seat]) === Infinity) continue;
      hitRacer(racer, banana.owner, 'banana');
      bananas.splice(i, 1);
      break;
    }
  }
}

function hitRacer(racer, owner, item) {
  if (racer.shieldTimer > 0) {
    racer.shieldTimer = 0;
    racer.shieldBlocks = (racer.shieldBlocks ?? 0) + 1;
    racer.invuln = RACE_RULES.shieldGrace;
    return;
  }
  const lost = Math.min(RACE_RULES.coinLoss, racer.coins ?? 0);
  racer.coins = (racer.coins ?? 0) - lost;
  racer.coinLosses = (racer.coinLosses ?? 0) + lost;
  const spin = item === 'banana' || item === 'pulse';
  const stun = spin ? RACE_RULES.spinTime : RACE_RULES.tumbleTime;
  racer.spin = racer.spinDuration = stun;
  racer.stall = false;
  racer.invuln = stun + RACE_RULES.hitProtection;
  racer.hitCount = (racer.hitCount ?? 0) + 1;
  racer.hitBy = owner;
  racer.hitItem = item;
  racer.trailingItem = null;
  racer.speed *= spin ? 0.45 : 0.12;
  racer.slip *= spin ? 0.45 : 0.12;
  racer.boost = racer.hop = 0;
  endDrift(racer);
}

function addShell(type, racer, seat, elapsed, room, course) {
  const back = racer.input.l === true;
  const angle = racer.angle + (back ? Math.PI : 0);
  const at = wrap(racer.at + Math.cos(angle) * 2.7 / stretchAt(course, racer), course.length);
  const [, left, right] = street(at, course, racer.lat);
  const bounds = forkLimits(course.map,at/course.length,racer.lat,racer.stage);
  const lat = clamp(racer.lat + Math.sin(angle) * 2.7, (bounds?.[0] ?? -left)+.75, (bounds?.[1] ?? right)-.75);
  let target = -1, nearest = Infinity;
  if (type === 'red_shell' && !back) {
    for (const [index, opponent] of room.racers.entries()) {
      if (index === seat || !canContact(opponent)) continue;
      const ahead = loopDelta(course, opponent.at, racer.at);
      if (ahead > 0 && ahead < nearest) { target = index; nearest = ahead; }
    }
  }
  if (room.shells.length >= SHELL_LIMIT) room.shells.shift();
  room.shells.push({ id: room.nextShellId++, type, owner: seat, at, lat, angle, target,
    speed: (type === 'red_shell' ? 58 : 62) + (back ? 0 : Math.max(0, racer.speed) * 0.35),
    bounces: 0, born: elapsed, expires: elapsed + (type === 'red_shell' ? 11000 : 8000) });
}

function shellContact(course, from, shell, start, end, stretch) {
  const x = loopDelta(course, from.at, start.at), y = from.lat - start.lat;
  const dx = loopDelta(course, shell.at, from.at) - loopDelta(course, end.at, start.at);
  const dy = (shell.lat - from.lat) - (end.lat - start.lat);
  return circleSweep(x * stretch, y, dx * stretch, dy, 1.4);
}

function moveShells(racers, previous, hulls, items, elapsed, seconds, course) {
  for (let index = items.shells.length - 1; index >= 0; index--) {
    const shell = items.shells[index];
    const from = { at: shell.at, lat: shell.lat };
    const [curve,,, stretch] = street(from.at, course, from.lat);
    const target = racers[shell.target];
    if (target && canContact(target)) {
      const ahead = Math.max(3, loopDelta(course, target.at, from.at) * stretch);
      shell.angle = Math.atan(clamp((target.lat - from.lat) / ahead, -0.72, 0.72));
    } else shell.angle -= curve * Math.cos(shell.angle) * shell.speed * seconds;
    shell.at = wrap(from.at + Math.cos(shell.angle) * shell.speed * seconds / stretch, course.length);
    shell.lat = from.lat + Math.sin(shell.angle) * shell.speed * seconds;
    const [, left, right] = street(shell.at, course, from.lat);
    const bounds = forkLimits(course.map,shell.at/course.length,from.lat,items.stage);
    const roadLat = clamp(shell.lat, (bounds?.[0] ?? -left) + .75, (bounds?.[1] ?? right) - .75);
    if (roadLat !== shell.lat) {
      shell.lat = roadLat;
      shell.angle = -shell.angle;
      if (++shell.bounces > (shell.type === 'red_shell' && shell.target < 0 ? 0 : 5)) { items.shells.splice(index, 1); continue; }
    }

    const along = loopDelta(course, shell.at, from.at), side = shell.lat - from.lat;
    let time = Infinity, struckSeat = -1, blocked = false, struckBanana = -1;
    for (const [seat, racer] of racers.entries()) {
      if (!canContact(racer) || (seat === shell.owner && elapsed - shell.born < BANANA_GRACE)) continue;
      const chassis = racer.invuln > 0 ? Infinity : itemChassisContact(course, from, along, side, hulls[seat]);
      let guard = racer.trailingItem && seat !== shell.owner
        ? shellContact(course, from, shell, trailingPosition(previous[seat], course), trailingPosition(racer, course), stretch) : Infinity;
      if (guard < Infinity && mix(clearance(previous[seat], course), clearance(racer, course), guard) >= 1.45) guard = Infinity;
      const contact = Math.min(chassis, guard);
      if (contact < time) {
        time = contact; struckSeat = seat; blocked = guard <= chassis;
      }
    }
    for (const [id, banana] of items.bananas.entries()) {
      const contact = shellContact(course, from, shell, banana, banana, stretch);
      if (contact < time) { time = contact; struckBanana = id; }
    }
    if (struckBanana >= 0) items.bananas.splice(struckBanana, 1);
    else if (struckSeat >= 0) {
      const racer = racers[struckSeat];
      if (blocked) {
        const position = trailingPosition(racer, course);
        racer.blockAt = position.at;
        racer.blockLat = position.lat;
        racer.itemBlockCount = (racer.itemBlockCount ?? 0) + 1;
        consumeSlot(racer);
      } else hitRacer(racer, shell.owner, shell.type);
    }
    if (time < Infinity) items.shells.splice(index, 1);
  }
}

function separate(racer, at, lateral, course) {
  // Position correction cannot advance a lap; the next movement tick owns lap timing.
  const old = racer.at;
  racer.at = clamp(old + at, -35, course.length * racer.lap - 0.001);
  // A contact can push a glider past a landing between two motion steps.
  if (racer.airHeight && flightHeight(course.map,old/course.length%1) !== null &&
      flightHeight(course.map,racer.at/course.length%1) === null) updateGlide(racer,1,null);
  const [, left, right] = street(racer.at, course, racer.lat);
  const hullWidth = kartWallReach(Math.sin(racer.angle - (racer.bodyYaw ?? 0)));
  const bounds = forkLimits(course.map,wrap(racer.at,course.length)/course.length,racer.lat,racer.stage);
  racer.lat = clamp(racer.lat + lateral, (bounds?.[0] ?? -left) + hullWidth, (bounds?.[1] ?? right) - hullWidth);
}

function kartHeight(racer, course) {
  return Math.max(racer.airHeight ?? 0, rampRise(racer.at, racer.lat, course, racer.stage)) + hopHeight(racer.hop ?? 0);
}

function resolveContacts(racers, previous, classSpeed, course, clock) {
  const reach = 2 * Math.hypot(RACE_RULES.kartHalfLength, RACE_RULES.kartHalfWidth);
  for (let i = 0; i < racers.length; i++) {
    const a = racers[i];
    if (!canContact(a)) continue;
    for (let j = i + 1; j < racers.length; j++) {
      const b = racers[j];
      if (!canContact(b)) continue;
      const oldA = previous[i], oldB = previous[j];
      const along = loopDelta(course, b.at, a.at), y = b.lat - a.lat;
      const oldAlong = loopDelta(course, oldB.at, oldA.at), oldY = oldB.lat - oldA.lat;
      // A sign change at half a lap is a wrap of the distance, not a crossing.
      if (Math.abs(along - oldAlong) > course.length / 2) continue;
      if (Math.min(Math.abs(along), Math.abs(oldAlong)) > reach / 0.5 && along * oldAlong > 0) continue;
      if (Math.min(Math.abs(y), Math.abs(oldY)) > reach && y * oldY > 0) continue;
      if (separated(course.map,(a.at + along*.5)/course.length%1,a.lat,b.lat)) continue;
      const mid = (a.lat + b.lat) * 0.5;
      const [curve,,, stretch] = street(a.at + along * 0.5, course, mid);
      const alongScale = stretch * clamp(1 - curve * mid, 0.6, 1.4);
      const turn = curve * stretch * along * 0.5;
      const aHeading = a.angle - turn, bHeading = b.angle + turn;
      const aHull = aHeading - (a.bodyYaw ?? 0), bHull = bHeading - (b.bodyYaw ?? 0);
      const contact = kartHullContact(along * alongScale, y, Math.cos(aHull), Math.sin(aHull),
        Math.cos(bHull), Math.sin(bHull), 1, 1, oldAlong * alongScale, oldY);
      if (!contact) continue;
      const { nx, ny, depth: overlap, time } = contact;
      const height = mix(kartHeight(oldB, course) - kartHeight(oldA, course),
        kartHeight(b, course) - kartHeight(a, course), time);
      if (Math.abs(height) > RACE_RULES.kartContactHeight) continue;
      const ta = kartTuning(RACER_STATS[a.characterIndex], a.kit), tb = kartTuning(RACER_STATS[b.characterIndex], b.kit);
      const ma = ta.mass, mb = tb.mass;
      // Remove only relative travel through the contact plane. Both karts keep
      // moving forward when they brush sides while aiming for the same pickup.
      const approach = (oldAlong - along) * alongScale * nx + (oldY - y) * ny;
      const depth = overlap + Math.max(0, approach) * (1 - time);
      const pushA = depth * mb / (ma + mb), pushB = depth - pushA;
      separate(a, -nx * pushA / alongScale, -ny * pushA, course);
      separate(b, nx * pushB / alongScale, ny * pushB, course);

      // Resolve the approach along the contact normal in the track coordinate frame.
      const aForward = nx * Math.cos(aHeading) + ny * Math.sin(aHeading);
      const aSide = ny * Math.cos(aHeading) - nx * Math.sin(aHeading);
      const bForward = nx * Math.cos(bHeading) + ny * Math.sin(bHeading);
      const bSide = ny * Math.cos(bHeading) - nx * Math.sin(bHeading);
      const impact = aForward * a.speed + aSide * a.slip - bForward * b.speed - bSide * b.slip;
      if (impact <= 0) continue;
      const impulse = kartImpactImpulse(impact, ma, mb);
      a.speed = clamp(a.speed - aForward * impulse / ma, -RACE_RULES.reverseSpeed, ta.maxSpeed * classSpeed * coinSpeedFactor(a.coins) + RACE_RULES.boostSpeed);
      b.speed = clamp(b.speed + bForward * impulse / mb, -RACE_RULES.reverseSpeed, tb.maxSpeed * classSpeed * coinSpeedFactor(b.coins) + RACE_RULES.boostSpeed);
      a.slip = clamp(a.slip - aSide * impulse / ma, -15, 15);
      b.slip = clamp(b.slip + bSide * impulse / mb, -15, 15);
      if (impact > RACE_RULES.bumpImpact && !(a.bumpCooldown > 0 || b.bumpCooldown > 0)) {
        a.bumpCooldown = b.bumpCooldown = RACE_RULES.bumpCooldown;
        a.bumpClock = b.bumpClock = clock;
        a.bumpCount = (a.bumpCount ?? 0) + 1;
        a.bumpWith = j;
        a.bumpImpact = impact;
        a.bumpAt = a.at + loopDelta(course, b.at, a.at) * 0.5;
        a.bumpLat = (a.lat + b.lat) * 0.5;
        a.bumpHeight = Math.max(0, (clearance(a, course) + clearance(b, course) + hopHeight(a.hop) + hopHeight(b.hop)) * 0.5);
      }
    }
  }
}

function botLane(racer, course, elapsed, lane, look, nearby, bananas, boxes, coinReady, drops, seat) {
  const fork = forkLane(course.map, wrap(racer.at,course.length)/course.length, racer.lat, seat, racer.stage, elapsed, course.length, racer.speed);
  if (fork !== null) return fork + lane*.22;
  const range = 14 + Math.max(0, racer.speed) * 0.58;
  let choice = Infinity, aim = lane;
  for (let i=0; i<course.pads.length; i+=5) {
    const ahead = loopDelta(course, station(course.pads,i) + course.padLength * 0.5, racer.at);
    const target = padLane(course.pads,i);
    const score = Math.abs(target - racer.lat) * 2 + Math.max(0, ahead) * 0.18;
    if (ahead >= -2 && ahead < range && score < choice && (ahead > 5 || Math.abs(target - racer.lat) < 4)) {
      choice = score;
      aim = target;
    }
  }
  // Look through the next gate and leave some room for overtaking.
  if (!course.ramps) {
    const t = wrap(racer.at, course.length) / course.length;
    if (course.map === 'sky-harbor') {
      gates: for (const [a, b] of ZONES.glides) for (const [u, x] of ZONES.rings) {
        const ahead = (a + u * (b - a) - t) * course.length;
        if (ahead >= 0 && ahead < range * 1.6) {
          aim = zoneLane(a,x-128,racer.stage) + clamp(lane,-2,2);
          choice = 0;
          break gates;
        }
      }
    } else if (course.map === 'coral-reef') {
      for (const [a, b, x] of ZONES.currents) {
        if (t < b && (a - t) * course.length < range) { aim = zoneLane(a,x-128,racer.stage) + lane; choice = 0; }
      }
    } else if (course.map === 'rainbow-orbit') {
      // Line up for reachable side ramps early at continuous boost speed.
      for (const [at,half,,pattern,x] of WORLD_RAMPS[course.map]) {
        const ahead = (at-t)*course.length;
        if (!x || ahead<0 || ahead>range*1.4 || !activeAt(pattern,racer.stage)) continue;
        if (Math.abs(x-128-racer.lat) > half+4) continue;
        aim = x-128 + lane*.4;
        choice = 0;
        break;
      }
    } else {
      const target = eventLane(course.map, t, course.length, elapsed, racer.speed, racer.stage);
      if (target !== null) { aim = target + lane * .3; choice = 0; }
    }
  }
  if (choice === Infinity && !racer.reserveItem && !racer.drawUntil && Math.abs(look) < 0.036) {
    for (let first = 0; first < boxes.length; first += ITEM_ROW.count) {
      const ahead = loopDelta(course, boxRow(course, first), racer.at);
      if (ahead < -1 || ahead >= range - 2) continue;
      for (let j = 0; j < ITEM_ROW.count; j++) {
        if (boxes[first+j] > elapsed) continue;
        const target = boxLane(j);
        const score = Math.abs(target - lane) + Math.abs(target - racer.lat) + Math.max(0, ahead) * 0.2;
        if (score < choice && (ahead > 7 || Math.abs(target - racer.lat) < ITEM_ROW.radius)) {
          choice = score;
          aim = target;
        }
      }
    }
  }
  // Prefer pads, gates and boxes. On open road, follow a reachable line of coins.
  if (choice === Infinity && racer.coins < RACE_RULES.coinCap && !racer.magnetTimer && Math.abs(look) < 0.035 && coinReady) {
    aim = coinLane(coinLayout(course.map), coinReady, elapsed, course.length, racer.at, racer.lat, lane, range, drops, seat);
  }
  for (const [ahead, lat, speed] of nearby) {
    if (ahead <= 0 || ahead > 10 + Math.max(0, racer.speed - speed) * 0.8 || Math.abs(aim - lat) >= 2.3) continue;
    aim = lat + (racer.lat < lat || racer.lat === lat && lane < lat ? -2.9 : 2.9);
  }
  for (const [ahead, lat] of bananas) {
    if (ahead < 1 || ahead > 14 || Math.abs(aim - lat) > 2.2) continue;
    aim = lat + (racer.lat < lat ? -3 : 3);
  }
  return clamp(aim, -9, 9);
}

function botItem(racer, turn, nearby) {
  if (!racer.item || racer.itemCooldown > 0 || racer.spin > 0 || racer.respawn > 0) return false;
  if (racer.item === 'coin_pouch') return !racer.boost;
  if (racer.item === 'magnet') return !racer.magnetTimer;
  if (racer.item === 'shield') return !racer.shieldTimer;
  if (racer.item === 'pulse') return nearby.some(([ahead, lat]) => Math.hypot(ahead, lat - racer.lat) <= RACE_RULES.pulseRadius);
  if (racer.item === 'mushroom') return !racer.boost && (Math.abs(racer.lat) > 12 ||
    Math.abs(turn) < 0.016 && Math.abs(racer.angle) < 0.25 && racer.airHeight <= 0);
  return nearby.some(([ahead, lat]) => {
    const offset = Math.abs(lat - racer.lat);
    if (racer.item === 'banana') return ahead < -3 && ahead > -22 && offset < 3;
    if (racer.item === 'red_shell') return ahead > 5 && ahead < 48;
    return ahead > 4 && ahead < 28 && Math.abs(lat - racer.lat - Math.tan(racer.angle) * ahead) < 2.5;
  }) || (!!racer.reserveItem && racer.item !== 'red_shell' && Math.abs(turn) < 0.016);
}

export function bot({ racer, map, difficulty = 'normal', clock = RACE_RULES.countdownMs,
  boxes = [], nearby = [], bananas = [], coinReady, drops }, seat) {
  if (!racer) return null;
  if (clock < RACE_RULES.countdownMs) {
    // Use the same launch window as players. Stagger starts without relying on every tick arriving.
    const held = difficulty === 'easy' && seat % 3 === 0 ? 0 : 540 + (seat * 67 % 350);
    return { f: clock >= RACE_RULES.countdownMs - held ? 1 : 0, b: 0, s: 0, d: false, i: false };
  }
  const course = circuit(map);
  const motion = course.ramps ? null : courseMotion(course.map, wrap(racer.at, course.length) / course.length, racer.lat, clock - RACE_RULES.countdownMs, racer.stage);
  const speed = Math.max(0, racer.speed);
  const tuning = kartTuning(RACER_STATS[racer.characterIndex ?? seat % RACER_STATS.length], racer.kit);
  const { aiSpeedFactor, aiSkill } = DIFFICULTY[difficulty];
  const cruise = tuning.maxSpeed * coinSpeedFactor(racer.coins) * (aiSpeedFactor + Math.max(0, CLASS_SPEED[difficulty] - 1) - (seat * 5 % 7) * 0.004);
  const rate = steeringRate(Math.max(1, speed), tuning) * (motion?.steer ?? 1);
  const [curve,,, stretch] = street(racer.at, course, racer.lat);
  const near = street(racer.at + (3 + speed * 0.2) / stretch, course, racer.lat)[0];
  const look = street(racer.at + (10 + speed * 0.5) / stretch, course, racer.lat)[0];
  const lane = (seat % 4 - 1.5) * 1.5 + clamp((near * 0.45 + look * 0.55) * 85, -3, 3);
  const aim = botLane(racer, course, clock - RACE_RULES.countdownMs, lane, look, nearby, bananas, boxes, coinReady, drops, seat);
  if (motion?.kind === 'glide') {
    return { f: 1, b: 0, s: flightSteer(aim,racer.lat), d: false, p: false, i: botItem(racer, look, nearby) };
  }
  const roll = roadRoll(course.map, wrap(racer.at,course.length)/course.length);
  const follow = Math.cos(roll) * mix(curve, near, 0.28) * speed / clamp(1 - curve * racer.lat, 0.6, 1.4);
  const air = !!WORLD_RAMPS[course.map] && racer.airHeight > 0 && motion?.kind !== 'glide';
  const nearWall = Math.abs(racer.lat) > roadHalf(course.map,racer.at/course.length%1)-2;
  const desiredSide = clamp(((nearWall ? lane : aim) - racer.lat) * 1.4, -8, 8);
  const heading = clamp(desiredSide / Math.max(speed, 9) + follow / (motion?.grip ?? 13), -0.53, 0.53);
  const yaw = follow + (heading - racer.angle) * 4.2;
  const steer = clamp(yaw / (rate * (air ? 0.4 : 1)), -1, 1);

  let target = cruise * (motion?.speed ?? 1);
  for (let distance = 0; distance <= 48; distance += 6) {
    const curvature = street(racer.at + distance / stretch, course, aim)[0];
    const safeCurve = Math.abs(curvature) / clamp(1 - curvature * aim, 0.65, 1.35);
    const corner = tuning.turnRate * (0.48 + aiSkill * 0.18) / Math.max(0.015, safeCurve);
    target = Math.min(target, Math.sqrt(corner * corner + 2 * 14 * distance));
  }
  if (nearWall || Math.abs(racer.angle) > 0.6) target = Math.min(target, 15);
  const throttle = clamp((target - speed) * 0.48 + 0.35, 0, 1);
  const brake = clamp((speed - target - 1.1) * 0.18, 0, 0.85);
  return { f: throttle, b: brake, s: steer, d: false, p: air && racer.trickTime === null, i: botItem(racer, look, nearby) };
}

function collectCoins(racer, seat, layout, course, room, elapsed, ids) {
  const t = wrap(racer.at, course.length) / course.length;
  const height = Math.max(0, clearance(racer, course));
  for (const id of nearbyCoinIds(layout, t, racer.lat, course.length, height, racer.magnetTimer, ids,room.map)) {
    if (room.coinReady[id] > elapsed || closedCoin(layout[id],room.stage,room.map)) continue;
    room.coinReady[id] = Math.round(elapsed + RACE_RULES.coinRespawn * 1000);
    gainCoins(racer, 1, id, CLASS_SPEED[room.difficulty]);
  }
  if (room.drops.length) {
    claimDrops(room.drops, seat, Math.round(elapsed), racer.at, racer.lat, course.length, height, racer.magnetTimer, ids,room.map);
    for (const id of ids) gainCoins(racer, 1, id, CLASS_SPEED[room.difficulty]);
  }
}

function pulse(racers, source, seat, course) {
  const height = kartHeight(source, course);
  const stretch = stretchAt(course, source);
  for (const target of racers) {
    if (target === source || !canContact(target) || target.invuln > 0 || separated(course.map,(source.at/course.length)%1,source.lat,target.lat)) continue;
    const along = loopDelta(course, target.at, source.at) * stretch;
    if (Math.hypot(along, target.lat - source.lat, kartHeight(target, course) - height) <= RACE_RULES.pulseRadius) {
      hitRacer(target, seat, 'pulse');
    }
  }
}

function simulateSubstep(state, inputs, clock, dtMs, layout, ids) {
  const elapsed = Math.max(0, clock - RACE_RULES.countdownMs);
  const course = circuit(state.map);
  state.stage = nextCourseStage(state.map, state.stage ?? 1, state.racers, course.length);
  const { bananas, shells } = state;
  for (let i = bananas.length - 1; i >= 0; i--) if (bananas[i].expires <= elapsed) bananas.splice(i, 1);
  for (let i = shells.length - 1; i >= 0; i--) if (shells[i].expires <= elapsed) shells.splice(i, 1);
  const racers = state.racers.map((previous, seat) => {
    const racer = { ...previous };
    if (state.stage) racer.stage = state.stage;
    if (racer.abandoned || (racer.bot && racer.finish !== null)) return racer;
    const driving = racer.finish === null;
    if (driving) racer.silence += dtMs;
    const actions = inputs?.[seat] ?? [];
    let item = false, released = false, driftPressed = false;
    for (const action of actions) {
      if (!valid(action)) continue;
      if (action.q !== undefined) {
        if (action.q <= (racer.inputAck ?? 0)) continue;
        racer.inputAck = action.q;
        racer.inputClock = clock;
      }
      if (action.ping !== undefined) racer.ping = action.ping;
      if (!driving) continue;
      driftPressed ||= action.p === true || action.d && !racer.input.d;
      if (state.clock < RACE_RULES.countdownMs && action.f <= 0.5) racer.launchHeldAt = null;
      racer.input = { f: action.f, b: action.b, s: action.s, d: action.d, h: action.h === true, l: action.l === true };
      racer.silence = 0;
      item ||= action.i;
      released ||= action.r === true;
    }
    if (!driving) return racer;
    if (racer.silence >= 650) racer.input = NEUTRAL;
    if (elapsed <= 0) racer.driftHeld = racer.input.d;
    launch(racer, state.clock, clock, CLASS_SPEED[state.difficulty]);
    racer.item = itemKind(racer.item);
    racer.reserveItem = itemKind(racer.reserveItem);
    if (elapsed > 0) move(racer, seat, dtMs / 1000, item && state.elapsed > 0, released && state.elapsed > 0,
      driftPressed && state.elapsed > 0, elapsed, state, course);
    return racer;
  });
  if (elapsed > 0) {
    expireDrops(state.drops, Math.round(elapsed));
    for (const [seat, racer] of racers.entries()) {
      if (racer.finish === null && !racer.abandoned && !(racer.spin > 0 || racer.respawn > 0)) {
        collectCoins(racer, seat, layout, course, state, elapsed, ids);
      }
    }
    for (const [seat, racer] of racers.entries()) {
      if (racer.itemUsed === 'pulse' && racer.itemUseCount !== state.racers[seat].itemUseCount) pulse(racers, racer, seat, course);
    }
    if (shells.length || bananas.length) {
      const hulls = racers.map((racer, seat) => itemChassis(state.racers[seat], racer, course));
      moveShells(racers, state.racers, hulls, state, elapsed, dtMs / 1000, course);
      hitBananas(course, racers, state.racers, hulls, bananas, elapsed);
    }
    for (let seat = 0; seat < racers.length; seat++) {
      const racer = racers[seat];
      const lost = racer.coinLosses - state.racers[seat].coinLosses;
      if (lost > 0) scatterCoins(state.drops, seat, lost, elapsed, racer.at, racer.lat, course.length,course.map);
    }
    resolveContacts(racers, state.racers, CLASS_SPEED[state.difficulty], course, clock);
  }
  if (state.finishDeadline == null) {
    const first = Math.min(...racers.map(racer => racer.finish ?? Infinity));
    if (first < Infinity) state.finishDeadline = first + RACE_RULES.finishWindowMs;
  }
  const timeout = raceDeadline(state);
  state.clock = clock;
  state.elapsed = elapsed;
  state.racers = racers;
  state.done = elapsed >= timeout || racers.every(racer => racer.finish !== null || racer.abandoned);
}

function startHostSeat(state) {
  return state.racers.findIndex(racer => racer.name !== null && !racer.bot && !racer.abandoned);
}

function stageRace(state, inputs, dtMs) {
  const stage = state.staging;
  if (stage.phase === 'waiting') {
    const hostSeat = startHostSeat(state);
    if (state.racers.some(racer => racer.abandoned)) return state;
    if (hostSeat >= 0 && !inputs?.[hostSeat]?.some(action => action?.startRace === true)) return state;
    return { ...state, staging: { ...stage, phase: 'loading' } };
  }
  const ms = stage.ms + dtMs;
  if (stage.phase === 'draw' || stage.phase === 'break') {
    const duration = stage.phase === 'draw' ? RACE_RULES.drawMs : RACE_RULES.intermissionMs;
    return { ...state, staging: ms < duration ? { ...stage, ms } : { ...stage, phase: 'loading', ms: 0 } };
  }
  const ready = stage.ready.map((confirmed, seat) =>
    confirmed || inputs?.[seat]?.some(action => action?.readyForRace === true) || false);
  const everyoneReady = state.racers.every((racer, seat) => racer.bot || racer.abandoned || ready[seat]);
  return { ...state, staging: ms >= RACE_RULES.loadingMinMs && (everyoneReady || ms >= RACE_RULES.loadingTimeoutMs)
    ? null : { ...stage, ms, ready } };
}

function raceDeadline(state) {
  // Give longer tracks the same metres-per-second budget as Palm Cove.
  return state.finishDeadline ?? Math.round(LIMIT * state.length / COURSE.length) * state.laps;
}

function cutoffClock(state) {
  return raceDeadline(state) + RACE_RULES.countdownMs;
}

export function step(state, inputs, dtMs) {
  if (state.done || !Number.isFinite(dtMs) || dtMs <= 0 || !state.racers.every(racer => racer.name !== null)) return { state };
  if (state.staging) return { state: stageRace(state, inputs, dtMs) };
  // Accumulate platform time so 33 ms packets still advance physics in exact 1/60 s steps.
  const networkClock = Math.max(state.networkClock ?? 0, state.clock) + dtMs;
  const hz = RACE_RULES.physicsHz;
  const first = Math.floor(state.clock * hz / 1000 + 1e-8) + 1;
  if (state.pendingInputs) inputs = state.pendingInputs.map((pending, seat) => pending.concat(inputs?.[seat] ?? []));
  if (Math.min(first * 1000 / hz, cutoffClock(state)) > networkClock + 1e-9) {
    const pendingInputs = state.racers.map((_, seat) => (inputs?.[seat] ?? []).filter(valid));
    return { state: { ...state, networkClock, pendingInputs } };
  }
  // Keep snapshots immutable while reusing the mutable item lists within this room update.
  const layout = coinLayout(state.map);
  const ids = [];
  state = { ...state, networkClock, boxes: state.boxes.slice(), bananas: state.bananas?.slice() ?? [], nextBananaId: state.nextBananaId ?? 1,
    coinReady: state.coinReady?.slice() ?? Array(layout.length).fill(0), drops: state.drops?.slice() ?? [],
    shells: state.shells?.map(shell => ({ ...shell })) ?? [], nextShellId: state.nextShellId ?? 1 };
  if (state.pendingInputs) delete state.pendingInputs;
  // Apply input edges once. Held controls carry over to the remaining physics ticks.
  for (let tick = first; !state.done; tick++) {
    const nextClock = tick * 1000 / hz;
    const clock = Math.min(nextClock, cutoffClock(state));
    if (clock > networkClock + 1e-9) break;
    simulateSubstep(state, tick === first ? inputs : null, clock, 1000 / hz - (nextClock - clock), layout, ids);
  }
  if (state.done && state.series) state = finishRound(state);
  return { state };
}

// Award one point per place, from eight down to one. Retirements score zero.
// A new grid keeps the same seats, but never carries over items or input edges.
function finishRound(state) {
  const { racers, series } = state;
  const points = racers.map(r => r.finish === null ? 0 :
    racers.length - racers.filter(other => other.finish !== null && other.finish < r.finish).length);
  const rounds = [...state.rounds, points];
  if (rounds.length === series.length) return { ...state, rounds };
  const next = initial(racers.length, null, { ...state, map: series[rounds.length], startGate: 'break' });
  next.rounds = rounds;
  racers.forEach(({ name, characterIndex, kit, paint, bot, abandoned, inputAck }, i) => {
    Object.assign(next.racers[i], { name, characterIndex, kit, paint, bot, abandoned, inputAck });
  });
  return next;
}

export function view(state, seat) {
  const racer = state.racers[seat];
  if (racer?.bot) {
    if (state.staging || state.done || racer.finish !== null || racer.abandoned) return { racer: null };
    const { at, lat, angle, speed, item, characterIndex, kit, airHeight, trickTime, boost, itemCooldown, spin, respawn,
      drawUntil, reserveItem, coins, shieldTimer, magnetTimer } = racer;
    const course = circuit(state.map);
    const nearby = [], bananas = [];
    for (const other of state.racers) {
      if (other === racer || !canContact(other)) continue;
      const ahead = loopDelta(course, other.at, at);
      if (ahead > -25 && ahead < 50) nearby.push([ahead, other.lat, other.speed]);
    }
    for (const hazard of state.bananas) {
      const ahead = loopDelta(course, hazard.at, at);
      if (ahead > 0 && ahead < 15 && (hazard.owner !== seat || state.elapsed >= hazard.born + BANANA_GRACE)) {
        bananas.push([ahead, hazard.lat]);
      }
    }
    return { racer: { at, lat, angle, speed, item, characterIndex, kit, airHeight, trickTime, boost, itemCooldown, spin, respawn,
      drawUntil, reserveItem, coins, shieldTimer, magnetTimer, stage: state.stage ?? 1 }, map: state.map, difficulty: state.difficulty,
      clock: state.clock, boxes: state.boxes, coinReady: state.coinReady, drops: state.drops, nearby, bananas };
  }
  if (state.staging?.phase === 'waiting') return { ...state, hostSeat: startHostSeat(state) };
  return state;
}

export function result(state) {
  if (!state.done) return { done: false };
  if (state.series) return { done: true,
    scores: state.racers.map((_, i) => state.rounds.reduce((n, row) => n + row[i], 0)),
    report: { series: state.series, rounds: state.rounds } };
  const scores = state.racers.map(racer => racer.finish === null ? Math.max(0, Math.round(racer.at)) : 500000 - racer.finish);
  return { done: true, scores, report: { dnf: state.racers.map(racer => racer.finish === null) } };
}
