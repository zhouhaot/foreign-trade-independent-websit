CREATE TABLE "purchase_order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"order_version_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"purchase_currency" varchar(3) NOT NULL,
	"status" varchar(10) DEFAULT 'DRAFT' NOT NULL,
	"ordered_on" date,
	"remark" varchar(2000) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "purchase_order_id_order_version_unique" UNIQUE("id","order_id","order_version_id"),
	CONSTRAINT "purchase_order_status_check" CHECK ("purchase_order"."status" in ('DRAFT','CONFIRMED','CANCELLED')),
	CONSTRAINT "purchase_order_row_version_check" CHECK ("purchase_order"."row_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchase_order_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"order_version_id" uuid NOT NULL,
	"order_line_id" uuid NOT NULL,
	"line_no" integer NOT NULL,
	"quantity" numeric(20, 2) NOT NULL,
	"unit_price" numeric(20, 2) NOT NULL,
	"line_amount" numeric(20, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	CONSTRAINT "purchase_line_number_unique" UNIQUE("purchase_order_id","line_no"),
	CONSTRAINT "purchase_line_order_line_unique" UNIQUE("purchase_order_id","order_line_id"),
	CONSTRAINT "purchase_line_quantity_check" CHECK ("purchase_order_line"."quantity" > 0),
	CONSTRAINT "purchase_line_price_check" CHECK ("purchase_order_line"."unit_price" > 0),
	CONSTRAINT "purchase_line_amount_check" CHECK ("purchase_order_line"."line_amount" = "purchase_order_line"."quantity" * "purchase_order_line"."unit_price")
);
--> statement-breakpoint
CREATE TABLE "shipment_allocation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipment_batch_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"order_version_id" uuid NOT NULL,
	"order_line_id" uuid NOT NULL,
	"quantity" numeric(20, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	CONSTRAINT "shipment_allocation_batch_line_unique" UNIQUE("shipment_batch_id","order_line_id"),
	CONSTRAINT "shipment_allocation_batch_id_unique" UNIQUE("shipment_batch_id","id"),
	CONSTRAINT "shipment_allocation_quantity_check" CHECK ("shipment_allocation"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "shipment_batch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"order_version_id" uuid NOT NULL,
	"batch_no" varchar(100) NOT NULL,
	"status" varchar(10) DEFAULT 'DRAFT' NOT NULL,
	"shipped_on" date,
	"origin" varchar(200),
	"destination" varchar(200),
	"remark" varchar(2000) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "shipment_batch_no_unique" UNIQUE("order_id","batch_no"),
	CONSTRAINT "shipment_batch_order_version_unique" UNIQUE("id","order_id","order_version_id"),
	CONSTRAINT "shipment_batch_status_check" CHECK ("shipment_batch"."status" in ('DRAFT','SHIPPED')),
	CONSTRAINT "shipment_batch_shipped_date_check" CHECK ("shipment_batch"."status" = 'DRAFT' or "shipment_batch"."shipped_on" is not null),
	CONSTRAINT "shipment_batch_row_version_check" CHECK ("shipment_batch"."row_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_en" varchar(200) NOT NULL,
	"name_cn" varchar(200),
	"country" varchar(100),
	"contact" varchar(200),
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "supplier_row_version_check" CHECK ("supplier"."row_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "transport_document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipment_batch_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"order_version_id" uuid NOT NULL,
	"document_type" varchar(50) NOT NULL,
	"document_no" varchar(100) NOT NULL,
	"issued_on" date,
	"status" varchar(10) DEFAULT 'DRAFT' NOT NULL,
	"remark" varchar(2000) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "transport_document_no_unique" UNIQUE("shipment_batch_id","document_type","document_no"),
	CONSTRAINT "transport_document_status_check" CHECK ("transport_document"."status" in ('DRAFT','ISSUED')),
	CONSTRAINT "transport_document_row_version_check" CHECK ("transport_document"."row_version" > 0)
);
--> statement-breakpoint
ALTER TABLE "sales_order" DROP CONSTRAINT "sales_order_order_progress_check";--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_version_id_unique" UNIQUE("order_version_id","id");--> statement-breakpoint
ALTER TABLE "order_version" ADD CONSTRAINT "order_version_order_id_id_unique" UNIQUE("order_id","id");--> statement-breakpoint
ALTER TABLE "sales_order" ADD CONSTRAINT "sales_order_id_owner_unique" UNIQUE("id","owner_user_id");--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_purchase_currency_currency_catalog_code_fk" FOREIGN KEY ("purchase_currency") REFERENCES "public"."currency_catalog"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_owner_fk" FOREIGN KEY ("order_id","owner_user_id") REFERENCES "public"."sales_order"("id","owner_user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_version_fk" FOREIGN KEY ("order_id","order_version_id") REFERENCES "public"."order_version"("order_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_order_line_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_line_parent_fk" FOREIGN KEY ("purchase_order_id","order_id","order_version_id") REFERENCES "public"."purchase_order"("id","order_id","order_version_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_line_trade_fk" FOREIGN KEY ("order_version_id","order_line_id") REFERENCES "public"."order_line"("order_version_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_allocation" ADD CONSTRAINT "shipment_allocation_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_allocation" ADD CONSTRAINT "shipment_allocation_parent_fk" FOREIGN KEY ("shipment_batch_id","order_id","order_version_id") REFERENCES "public"."shipment_batch"("id","order_id","order_version_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_allocation" ADD CONSTRAINT "shipment_allocation_trade_fk" FOREIGN KEY ("order_version_id","order_line_id") REFERENCES "public"."order_line"("order_version_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_batch" ADD CONSTRAINT "shipment_batch_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_batch" ADD CONSTRAINT "shipment_batch_owner_fk" FOREIGN KEY ("order_id","owner_user_id") REFERENCES "public"."sales_order"("id","owner_user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_batch" ADD CONSTRAINT "shipment_batch_version_fk" FOREIGN KEY ("order_id","order_version_id") REFERENCES "public"."order_version"("order_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_document" ADD CONSTRAINT "transport_document_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_document" ADD CONSTRAINT "transport_document_parent_fk" FOREIGN KEY ("shipment_batch_id","order_id","order_version_id") REFERENCES "public"."shipment_batch"("id","order_id","order_version_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchase_order_owner_created_idx" ON "purchase_order" USING btree ("owner_user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "purchase_line_trade_idx" ON "purchase_order_line" USING btree ("order_line_id");--> statement-breakpoint
CREATE INDEX "shipment_allocation_trade_idx" ON "shipment_allocation" USING btree ("order_line_id");--> statement-breakpoint
CREATE INDEX "shipment_batch_owner_created_idx" ON "shipment_batch" USING btree ("owner_user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "transport_document_order_idx" ON "transport_document" USING btree ("order_id");--> statement-breakpoint
ALTER TABLE "sales_order" ADD CONSTRAINT "sales_order_order_progress_check" CHECK ("sales_order"."order_progress" in ('PENDING_EXECUTION', 'PURCHASING', 'AWAITING_SHIPMENT', 'SHIPPED'));