/**
 * Transfer Certificate Acknowledgement of Receipt
 * (বিদ্যালয় পরিত্যাগপত্র প্রাপ্তি স্বীকারপত্র).
 *
 * Supports pre-delivery preparation (for physical signing) and confirmed post-delivery receipt
 * without ever fabricating signatures or receipt dates before delivery is confirmed.
 */

import React from 'react';
import { TransferCertificateRecord, TransferDeliveryRecord } from '../../../../types/withdrawal';
import { formatDateLongBn } from '../../../../services/withdrawalResolvers';
import { toBengaliNumber } from '../../../../utils/bengaliUtils';

interface AcknowledgementDocumentProps {
  certificate: TransferCertificateRecord;
  delivery?: TransferDeliveryRecord | null;
  draftRecipientName?: string;
  draftRecipientRelation?: string;
  draftRecipientMobile?: string;
}

export const AcknowledgementDocument: React.FC<AcknowledgementDocumentProps> = ({
  certificate,
  delivery,
  draftRecipientName,
  draftRecipientRelation,
  draftRecipientMobile,
}) => {
  const inst = certificate.snapshot.institution;
  const student = certificate.snapshot.student;
  const sig = certificate.snapshot.signatory;
  const isConfirmed = delivery?.confirmationStatus === 'confirmed';

  const recipientName = isConfirmed ? delivery.recipientName : draftRecipientName || '';
  const recipientRelation = isConfirmed ? delivery.recipientRelation : draftRecipientRelation || '';
  const recipientMobile = isConfirmed ? delivery.recipientMobile : draftRecipientMobile || '';

  return (
    <div
      className="bg-white text-black mx-auto flex flex-col justify-between border border-slate-300"
      style={{
        width: '794px',
        minHeight: '560px',
        padding: '32px 46px 28px 46px',
        fontFamily: "var(--font-bengali), 'Noto Serif Bengali', 'Kalpurush', serif",
        boxSizing: 'border-box',
      }}
    >
      <div>
        {/* Compact Institutional Header */}
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b-2 border-black">
          <div className="w-[62px] h-[62px] shrink-0 flex items-center justify-center">
            {inst.logoUrl ? (
              <img
                src={inst.logoUrl}
                alt={inst.nameBn}
                className="w-[58px] h-[58px] object-contain"
                crossOrigin="anonymous"
              />
            ) : null}
          </div>

          <div className="flex-1 text-center">
            <h1 className="text-[22px] font-black leading-tight">{inst.nameBn}</h1>
            {inst.addressBn && <p className="text-[12.5px] mt-0.5">{inst.addressBn}</p>}
            {inst.eiin && (
              <p className="text-[11.5px] font-semibold">
                ইআইআইএন (EIIN): {toBengaliNumber(inst.eiin)}
                {inst.mobile ? ` • মোবাইল: ${inst.mobile}` : ''}
              </p>
            )}
          </div>

          <div className="w-[62px] shrink-0" />
        </div>

        {/* Title & Receipt Status Bar */}
        <div className="text-center mt-4 mb-4">
          <h2 className="text-[18px] font-bold underline underline-offset-4">
            বিদ্যালয় পরিত্যাগপত্র প্রাপ্তি স্বীকারপত্র
          </h2>
          <p className="text-[12px] text-slate-600 mt-1">
            {isConfirmed
              ? `প্রাপ্তি নং: ${delivery.acknowledgementNo} • বিতরণ নিশ্চিতকৃত`
              : 'ভৌত স্বাক্ষরের জন্য প্রস্তুতকৃত (বিতরণ এখনো নিশ্চিত করা হয়নি)'}
          </p>
        </div>

        {/* Reference & Student Information Grid */}
        <table className="w-full border-collapse text-[13.5px] mb-4">
          <tbody>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5 w-[24%]">
                শিক্ষার্থীর নাম
              </td>
              <td className="border border-slate-700 px-3 py-1.5 w-[32%] font-semibold">
                {student.nameBn}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5 w-[20%]">
                শিক্ষার্থীর আইডি
              </td>
              <td className="border border-slate-700 px-3 py-1.5 w-[24%] font-mono text-[12.5px]">
                {student.studentId}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                পিতার নাম
              </td>
              <td className="border border-slate-700 px-3 py-1.5">{student.fatherNameBn}</td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                মাতার নাম
              </td>
              <td className="border border-slate-700 px-3 py-1.5">{student.motherNameBn}</td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                শ্রেণি ও রোল
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {student.classNameBn}
                {student.sectionNameBn ? ` (${student.sectionNameBn})` : ''}, রোল:{' '}
                {toBengaliNumber(student.classRoll)}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                আবেদন রেফারেন্স
              </td>
              <td className="border border-slate-700 px-3 py-1.5 font-mono text-[12.5px]">
                {certificate.snapshot.withdrawal.applicationNo}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                টিসি নম্বর ও স্মারক
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                <span className="font-mono font-bold">{certificate.tcNumber}</span> ({certificate.memoNo})
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                সনদ ইস্যুর তারিখ
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {formatDateLongBn(certificate.issueDate)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                গ্রহীতার নাম ও সম্পর্ক
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {recipientName
                  ? `${recipientName}${recipientRelation ? ` (${recipientRelation})` : ''}`
                  : '....................................................'}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                মোবাইল ও গ্রহণের তারিখ
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {recipientMobile ? (
                  <span className="font-mono text-[12.5px]">{recipientMobile}</span>
                ) : (
                  '..........................'
                )}
                {' / '}
                {isConfirmed ? formatDateLongBn(delivery.deliveryDate) : '....../....../......'}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Declaration */}
        <p className="text-[14px] leading-relaxed text-justify mt-3">
          আমি নিম্নস্বাক্ষরকারী অত্র মর্মে স্বীকার করিতেছি যে, উপর্যুক্ত শিক্ষার্থীর মূল বিদ্যালয়
          পরিত্যাগপত্র (টিসি নম্বর: <strong className="font-mono">{certificate.tcNumber}</strong>)
          সঠিক অবস্থায় বুঝিয়া পাইলাম।
        </p>
      </div>

      {/* Signature Row */}
      <div className="grid grid-cols-3 gap-6 pt-16 text-center text-[13px]">
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">গ্রহীতার স্বাক্ষর ও তারিখ</div>
          {recipientName && <div className="text-[12px] text-slate-700 mt-0.5">{recipientName}</div>}
        </div>
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">বিতরণকারী কর্মকর্তা</div>
          <div className="text-[12px] text-slate-700 mt-0.5">
            {isConfirmed ? delivery.deliveringOfficerName : 'নাম ও স্বাক্ষর'}
          </div>
        </div>
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">প্রতিষ্ঠান প্রধান / অনুমোদিত প্রতিনিধি</div>
          <div className="text-[12px] text-slate-700 mt-0.5">{sig.nameBn}</div>
        </div>
      </div>
    </div>
  );
};
