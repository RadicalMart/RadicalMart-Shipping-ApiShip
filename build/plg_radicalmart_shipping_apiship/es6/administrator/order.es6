/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipAdministratorOrder {
	initialize = false;

	initialization() {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-order';
		this.el_container = ElementsUtil.getElementByAttribute(this.attribute, 'container');
		if (!this.el_container) {
			return;
		}

		this.el_form = this.el_container.closest('form');
		this.options = Joomla.getOptions('plg_radicalmart_shipping_apiship.administrator.order');
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			success: ElementsUtil.getElementByAttribute(this.attribute, 'message'),
			error: ElementsUtil.getElementByAttribute(this.attribute, 'error'),
			loading: ElementsUtil.getElementByAttribute(this.attribute, 'loading')
		});
		if (!this.el_form || !this.options?.controller) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(this.options.controller);
			this.el_tariff = ElementsUtil.getElementByAttribute(this.attribute, 'tariff');
			this.el_price = ElementsUtil.getElementByAttribute(this.attribute, 'price');
			this.el_actions = ElementsUtil.getElementByAttribute(this.attribute, 'actions');
			this.el_point_id = document.querySelector('[name="jform[shipping][edit][point][id]"]');
			this.el_address_string = document.querySelector('[name="jform[shipping][edit][address][string]"]');
			this.getPriceRequest = false;

			if (this.el_point_id) {
				let el_points = ElementsUtil.getClosestByAttribute(
					'radicalmart-shipping-apiship-field-points', 'container', this.el_point_id);
				if (el_points) {
					el_points.addEventListener('balloonopen', () => this.toggleDetails(false));
					el_points.addEventListener('balloonclose', () => this.toggleDetails(true));
				}
			} else if (this.el_address_string) {
				let el_address = ElementsUtil.getClosestByAttribute(
					'radicalmart-shipping-apiship-field-address', 'container', this.el_address_string);
				if (el_address) {
					el_address.addEventListener('address_not_valid', () => this.toggleDetails(false));
					el_address.addEventListener('address_valid', () => this.toggleDetails(true));
				}
			}

			let el_modal = document.getElementById(this.el_container.getAttribute('data-modal_id'));
			if (el_modal) {
				el_modal.addEventListener('show.bs.modal', () => {
					this.loadTariffs().then();
				});
			}

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipAdministratorOrderAfterInitialization',
				{instance: this}, document, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		}
	}

	toggleDetails(show) {
		[this.el_tariff, this.el_price, this.el_actions].forEach((el_element) => {
			if (el_element) {
				el_element.style.display = (show) ? '' : 'none';
			}
		});
	}

	async loadTariffs() {
		if (!this.initialize) {
			return;
		}

		let el_tariff = document.querySelector('[name="jform[shipping][edit][tariff][id]"]'),
			el_container = ElementsUtil.getClosestByAttribute(
				'radicalmart-shipping-apiship-field-tariffs', 'container', el_tariff),
			field = ClassLoaderUtil.getInstance('RadicalMartShippingApiShipFieldTariffs', el_container);
		if (!field?.initialize) {
			return;
		}

		let canBeLoaded = (this.el_point_id)
			? parseInt(this.el_point_id.value, 10) > 0
			: !!this.el_address_string?.value;
		if (!canBeLoaded) {
			this.toggleDetails(false);
			el_tariff.value = '0';

			return;
		}

		this.messages.clean();
		this.messages.loading();

		try {
			await field.loadList();
			if (this.el_tariff) {
				this.el_tariff.style.display = '';
			}
		} catch (error) {
			this.messages.error(error);
		} finally {
			if (!this.getPriceRequest) {
				this.messages.loading(false);
			}
		}
	}

	async getShippingPrice() {
		this.getPriceRequest = true;
		this.messages.clean();
		this.messages.loading();
		if (this.el_price) {
			this.el_price.style.display = 'none';
		}
		if (this.el_actions) {
			this.el_actions.style.display = 'none';
		}

		try {
			let formData = new FormData(this.el_form);
			formData.set('jform[shipping][recalculate_price]', '1');
			document.querySelectorAll('[name*="jform[shipping][edit]"]').forEach((el_input) => {
				formData.set(el_input.name.replace('[edit]', ''), el_input.value);
			});

			let response = await this.ajax.sendAjax('getAdministratorShippingPrice', formData),
				price_base = parseFloat(response.price.base),
				price_recipient = parseFloat(response.price.recipient),
				is_recipient_payment = response.price.is_recipient_payment,
				hasPrice = (is_recipient_payment) ? price_recipient > 0 : price_base > 0;

			document.querySelector('[name="jform[shipping][edit][price][base]"]').value = price_base;
			document.querySelector('[name="jform[shipping][edit][price][recipient]"]').value = price_recipient;
			if (is_recipient_payment) {
				document.querySelector('[name="jform[shipping][edit][price][update]"]').checked = true;
			}

			if (!hasPrice) {
				if (response.message) {
					this.messages.success(response.message, false, 0, false);
				}
				if (response.error) {
					this.messages.error(response.error);
				}

				return response;
			}

			if (this.el_price) {
				let el_base = ElementsUtil.getElementByAttribute(this.attribute, 'price_base', this.el_price),
					el_recipient = ElementsUtil.getElementByAttribute(this.attribute, 'price_recipient', this.el_price);
				if (el_base) {
					el_base.style.display = (is_recipient_payment) ? 'none' : '';
				}
				if (el_recipient) {
					el_recipient.style.display = (is_recipient_payment) ? '' : 'none';
				}
				this.el_price.style.display = '';
			}
			if (this.el_actions) {
				this.el_actions.style.display = '';
			}

			return response;
		} catch (error) {
			this.messages.error(error);

			return null;
		} finally {
			this.getPriceRequest = false;
			this.messages.loading(false);
		}
	}

	setValues(save = false) {
		let updatePrice = document.querySelector('[name="jform[shipping][edit][price][update]"]').checked;
		document.querySelectorAll('[name*="jform[shipping][edit]"]').forEach((el_edit) => {
			let name = el_edit.name;
			if (name === 'jform[shipping][edit][price][base]' && !updatePrice) {
				return;
			}

			let el_source = document.querySelector('[name="' + name.replace('[edit]', '') + '"]');
			if (el_source) {
				el_source.value = el_edit.value;
			}
		});

		Joomla.sendForm((save) ? 'order.apply' : 'order.reload');
	}
}

// Loader
/** @type {RadicalMartShippingApiShipAdministratorOrder} */
let instance = ClassLoaderUtil.toWindow(RadicalMartShippingApiShipAdministratorOrder);
document.addEventListener('DOMContentLoaded', () => {
	instance.initialization();
});
