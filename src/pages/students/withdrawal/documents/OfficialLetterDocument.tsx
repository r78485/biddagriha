/**
 * Official Institutional Transfer Letter Document
 * (বিদ্যালয় পরিত্যাগপত্র প্রদান সংক্রান্ত পত্র).
 * Reuses Biddalok's existing `CommitteeLetterhead` (`প্রতিষ্ঠানের অফিশিয়াল প্যাড`).
 */

import React from 'react';
import { Institution } from '../../../../types';
import { TransferCertificateRecord } from '../../../../types/withdrawal';
import { CommitteeLetterhead } from '../../../../components/committee/CommitteeLetterhead';
import { formatDateLongBn } from '../../../../services/withdrawalResolvers';
import { toBengaliNumber } from '../../../../utils/bengaliUtils';

interface OfficialLetterDocumentProps {
  institution: Institution | null | undefined;
  certificate: TransferCertificateRecord;
}

export const OfficialLetterDocument: React.FC<OfficialLetterDocumentProps> = ({
  institution,
  certificate,
}) => {
  const letter = certificate.officialLetter;
  if (!letter) {
    return (
      <div className="p-8 text-center text-sm text-slate-600 bg-white border border-slate-200 rounded-lg">
        এই সনদের জন্য এখনো কোনো দাপ্তরিক পত্র প্রস্তুত করা হয়নি।
      </div>
    );
  }

  const sig = certificate.snapshot.signatory;
  const dateDisplay = formatDateLongBn(letter.issueDate).replace(/\s*খ্রি:$/, '');

  return (
    <div
      className="bg-white text-black mx-auto flex flex-col justify-between"
      style={{
        width: '794px',
        minHeight: '1123px',
        padding: '38px 54px 36px 54px',
        fontFamily: "var(--font-bengali), 'Noto Serif Bengali', 'Kalpurush', serif",
        boxSizing: 'border-box',
      }}
    >
      <div>
        <CommitteeLetterhead
          institution={institution}
          memoNo={letter.memoNo}
          date={dateDisplay}
          subTitle="বিদ্যালয় পরিত্যাগপত্র প্রদান সংক্রান্ত পত্র"
          showGovtApprovedHeader={false}
        />

        {/* Recipient Block */}
        <div className="mt-6 text-[14.5px] leading-relaxed space-y-0.5">
          <div className="font-semibold">বরাবর,</div>
          <div className="font-bold">{letter.recipientTitleBn}</div>
          {letter.recipientNameBn && <div>{letter.recipientNameBn}</div>}
          {letter.recipientInstitutionBn && <div>{letter.recipientInstitutionBn}</div>}
          {letter.recipientAddressBn && <div>{letter.recipientAddressBn}</div>}
        </div>

        {/* Subject Line */}
        <div className="mt-5 text-[15px] leading-relaxed">
          <span className="font-bold">বিষয়: </span>
          <span className="font-semibold underline underline-offset-4">{letter.subjectBn}</span>
        </div>

        {/* Salutation & Body */}
        <div className="mt-5 text-[15px] leading-[1.85] text-justify space-y-3.5">
          <div>মহোদয়,</div>
          {letter.bodyParagraphsBn.map((para, idx) => (
            <p key={idx} style={{ textIndent: idx === 0 ? '2em' : '0' }}>
              {para}
            </p>
          ))}
        </div>

        {/* Reference Summary Table */}
        <div className="mt-6 border border-slate-300 rounded-md overflow-hidden text-[13px]">
          <table className="w-full border-collapse">
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="bg-slate-50 font-semibold px-3 py-1.5 w-[28%]">আবেদন নম্বর</td>
                <td className="px-3 py-1.5 w-[22%] font-mono">
                  {certificate.snapshot.withdrawal.applicationNo}
                </td>
                <td className="bg-slate-50 font-semibold px-3 py-1.5 w-[25%]">টিসি নম্বর</td>
                <td className="px-3 py-1.5 w-[25%] font-mono font-semibold">
                  {certificate.tcNumber}
                </td>
              </tr>
              <tr>
                <td className="bg-slate-50 font-semibold px-3 py-1.5">শিক্ষার্থীর আইডি</td>
                <td className="px-3 py-1.5 font-mono">{certificate.snapshot.student.studentId}</td>
                <td className="bg-slate-50 font-semibold px-3 py-1.5">ইস্যুর তারিখ</td>
                <td className="px-3 py-1.5">{formatDateLongBn(certificate.issueDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Enclosures */}
        {letter.enclosuresBn.length > 0 && (
          <div className="mt-6 text-[14px]">
            <div className="font-bold mb-1">সংযুক্তি:</div>
            <ol className="list-none space-y-0.5 pl-2">
              {letter.enclosuresBn.map((enc, idx) => (
                <li key={idx}>
                  {toBengaliNumber(idx + 1)}। {enc}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Authorized Issuing Authority Signature Block */}
      <div className="flex justify-end pt-14 pb-4">
        <div className="text-center min-w-[230px]">
          <div className="text-[14px] mb-12">আপনার বিশ্বস্ত,</div>
          <div className="border-t border-slate-700 pt-1.5">
            <div className="font-bold text-[15px]">{sig.nameBn}</div>
            <div className="text-[13.5px]">{sig.designationBn}</div>
            <div className="text-[13.5px]">{sig.institutionNameBn}</div>
            {sig.institutionAddressShortBn && (
              <div className="text-[13px]">{sig.institutionAddressShortBn}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
